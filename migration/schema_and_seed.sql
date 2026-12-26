
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DROP TABLE IF EXISTS
    safety_events,
    telemetry_logs,
    waypoints,
    missions,
    mission_templates,
    sites,
    maintenance_logs,
    drones,
    users,
    organisations
CASCADE;

CREATE TABLE IF NOT EXISTS organisations (
    org_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_name      TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
    user_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL,
    role       TEXT NOT NULL DEFAULT 'operator',
    org_id     UUID NOT NULL REFERENCES organisations(org_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drones (
    drone_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model      TEXT NOT NULL,
    serial_no  TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'available',
    org_id     UUID NOT NULL REFERENCES organisations(org_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_logs (
    maint_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    maint_type  TEXT NOT NULL,
    description TEXT NOT NULL,
    "timestamp" TIMESTAMPTZ NOT NULL DEFAULT now(),
    drone_id    UUID NOT NULL REFERENCES drones(drone_id) ON DELETE CASCADE ON UPDATE CASCADE,
    user_id     UUID REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sites (
    site_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_name  TEXT NOT NULL,
    user_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mission_templates (
    template_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pattern_type        TEXT NOT NULL,
    default_speed_mps   NUMERIC(6, 2) NOT NULL,
    default_overlap_pct NUMERIC(5, 2) NOT NULL,
    camera_oblique_deg  NUMERIC(5, 2) NOT NULL,
    user_id             UUID NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS missions (
    mission_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status      TEXT NOT NULL DEFAULT 'planned',
    start_time  TIMESTAMPTZ,
    end_time    TIMESTAMPTZ,
    drone_id    UUID NOT NULL REFERENCES drones(drone_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    site_id     UUID NOT NULL REFERENCES sites(site_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    template_id UUID NOT NULL REFERENCES mission_templates(template_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS waypoints (
    mission_id UUID NOT NULL REFERENCES missions(mission_id) ON DELETE CASCADE ON UPDATE CASCADE,
    wp_seq     INTEGER NOT NULL,
    latitude   NUMERIC(9, 6) NOT NULL,
    longitude  NUMERIC(9, 6) NOT NULL,
    alt_agl    NUMERIC(8, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (mission_id, wp_seq)
);

CREATE TABLE IF NOT EXISTS telemetry_logs (
    log_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id  UUID NOT NULL REFERENCES missions(mission_id) ON DELETE CASCADE ON UPDATE CASCADE,
    ts          TIMESTAMPTZ NOT NULL DEFAULT now(),
    battery_pct NUMERIC(5, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS safety_events (
    event_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id UUID NOT NULL REFERENCES missions(mission_id) ON DELETE CASCADE ON UPDATE CASCADE,
    time_stamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    event_type TEXT NOT NULL,
    severity   TEXT NOT NULL DEFAULT 'low',
    details    TEXT NOT NULL
);

DO $$ BEGIN
    ALTER TABLE organisations
        ADD CONSTRAINT uq_organisations_contact_email UNIQUE (contact_email);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE organisations
        ADD CONSTRAINT chk_organisations_email_format
        CHECK (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE users
        ADD CONSTRAINT chk_users_role
        CHECK (role IN ('admin', 'operator', 'pilot', 'technician', 'viewer'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE drones
        ADD CONSTRAINT uq_drones_serial_no UNIQUE (serial_no);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE drones
        ADD CONSTRAINT chk_drones_status
        CHECK (status IN ('available', 'in_flight', 'maintenance', 'retired'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE maintenance_logs
        ADD CONSTRAINT chk_maintenance_logs_type
        CHECK (maint_type IN ('routine', 'repair', 'calibration', 'battery_service', 'firmware_update', 'inspection'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE mission_templates
        ADD CONSTRAINT chk_mission_templates_pattern
        CHECK (pattern_type IN ('grid', 'crosshatch', 'corridor', 'orbit', 'perimeter', 'manual'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE mission_templates
        ADD CONSTRAINT chk_mission_templates_speed
        CHECK (default_speed_mps > 0 AND default_speed_mps <= 50);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE mission_templates
        ADD CONSTRAINT chk_mission_templates_overlap
        CHECK (default_overlap_pct >= 0 AND default_overlap_pct <= 95);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE mission_templates
        ADD CONSTRAINT chk_mission_templates_oblique
        CHECK (camera_oblique_deg >= -90 AND camera_oblique_deg <= 90);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE missions
        ADD CONSTRAINT chk_missions_status
        CHECK (status IN ('planned', 'active', 'completed', 'aborted', 'cancelled'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE missions
        ADD CONSTRAINT chk_missions_time_order
        CHECK (end_time IS NULL OR start_time IS NULL OR end_time >= start_time);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE waypoints
        ADD CONSTRAINT chk_waypoints_seq_positive
        CHECK (wp_seq >= 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE waypoints
        ADD CONSTRAINT chk_waypoints_latitude
        CHECK (latitude >= -90 AND latitude <= 90);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE waypoints
        ADD CONSTRAINT chk_waypoints_longitude
        CHECK (longitude >= -180 AND longitude <= 180);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE waypoints
        ADD CONSTRAINT chk_waypoints_alt_agl
        CHECK (alt_agl >= 0 AND alt_agl <= 5000);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE telemetry_logs
        ADD CONSTRAINT chk_telemetry_battery_pct
        CHECK (battery_pct >= 0 AND battery_pct <= 100);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE safety_events
        ADD CONSTRAINT chk_safety_events_severity
        CHECK (severity IN ('low', 'medium', 'high', 'critical'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_organisations_created_at ON organisations (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_organisations_org_name   ON organisations (org_name);

CREATE INDEX IF NOT EXISTS idx_users_org_id     ON users (org_id);
CREATE INDEX IF NOT EXISTS idx_users_role       ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_org_role   ON users (org_id, role);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_drones_org_id     ON drones (org_id);
CREATE INDEX IF NOT EXISTS idx_drones_status     ON drones (status);
CREATE INDEX IF NOT EXISTS idx_drones_org_status ON drones (org_id, status);
CREATE INDEX IF NOT EXISTS idx_drones_created_at ON drones (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_drone_id ON maintenance_logs (drone_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_user_id  ON maintenance_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_type     ON maintenance_logs (maint_type);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_ts       ON maintenance_logs ("timestamp" DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_drone_ts ON maintenance_logs (drone_id, "timestamp" DESC);

CREATE INDEX IF NOT EXISTS idx_sites_user_id    ON sites (user_id);
CREATE INDEX IF NOT EXISTS idx_sites_created_at ON sites (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mission_templates_user_id    ON mission_templates (user_id);
CREATE INDEX IF NOT EXISTS idx_mission_templates_pattern    ON mission_templates (pattern_type);
CREATE INDEX IF NOT EXISTS idx_mission_templates_created_at ON mission_templates (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_missions_drone_id          ON missions (drone_id);
CREATE INDEX IF NOT EXISTS idx_missions_site_id           ON missions (site_id);
CREATE INDEX IF NOT EXISTS idx_missions_user_id           ON missions (user_id);
CREATE INDEX IF NOT EXISTS idx_missions_template_id       ON missions (template_id);
CREATE INDEX IF NOT EXISTS idx_missions_status            ON missions (status);
CREATE INDEX IF NOT EXISTS idx_missions_status_created_at ON missions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_missions_start_time        ON missions (start_time DESC);
CREATE INDEX IF NOT EXISTS idx_missions_created_at        ON missions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_telemetry_logs_mission_ts ON telemetry_logs (mission_id, ts DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_logs_ts         ON telemetry_logs (ts DESC);

CREATE INDEX IF NOT EXISTS idx_safety_events_mission_ts ON safety_events (mission_id, time_stamp DESC);
CREATE INDEX IF NOT EXISTS idx_safety_events_severity   ON safety_events (severity);
CREATE INDEX IF NOT EXISTS idx_safety_events_type       ON safety_events (event_type);
CREATE INDEX IF NOT EXISTS idx_safety_events_ts         ON safety_events (time_stamp DESC);

ALTER TABLE organisations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE drones            ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_logs  ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites             ENABLE ROW LEVEL SECURITY;
ALTER TABLE mission_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE missions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE waypoints         ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetry_logs    ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_events     ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public CRUD on organisations" ON organisations;
CREATE POLICY "Allow public CRUD on organisations"
    ON organisations FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on users" ON users;
CREATE POLICY "Allow public CRUD on users"
    ON users FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on drones" ON drones;
CREATE POLICY "Allow public CRUD on drones"
    ON drones FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on maintenance_logs" ON maintenance_logs;
CREATE POLICY "Allow public CRUD on maintenance_logs"
    ON maintenance_logs FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on sites" ON sites;
CREATE POLICY "Allow public CRUD on sites"
    ON sites FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on mission_templates" ON mission_templates;
CREATE POLICY "Allow public CRUD on mission_templates"
    ON mission_templates FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on missions" ON missions;
CREATE POLICY "Allow public CRUD on missions"
    ON missions FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on waypoints" ON waypoints;
CREATE POLICY "Allow public CRUD on waypoints"
    ON waypoints FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on telemetry_logs" ON telemetry_logs;
CREATE POLICY "Allow public CRUD on telemetry_logs"
    ON telemetry_logs FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public CRUD on safety_events" ON safety_events;
CREATE POLICY "Allow public CRUD on safety_events"
    ON safety_events FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

INSERT INTO organisations (org_id, org_name, contact_email) VALUES
    ('10000000-0000-4000-8000-000000000001', 'AeroSurvey India Pvt Ltd', 'ops@aerosurvey.in'),
    ('10000000-0000-4000-8000-000000000002', 'SkyGrid Infrastructure', 'dispatch@skygrid.io'),
    ('10000000-0000-4000-8000-000000000003', 'TerraMap AgriTech', 'fleet@terramap.com'),
    ('10000000-0000-4000-8000-000000000004', 'Vayu Dynamics', 'support@vayudynamics.in'),
    ('10000000-0000-4000-8000-000000000005', 'Horizon Coastal Guard', 'telemetry@horizoncoastal.org'),
    ('10000000-0000-4000-8000-000000000006', 'pex Mining Solutions', 'uav@apexmining.com')
ON CONFLICT (org_id) DO NOTHING;

INSERT INTO users (user_id, name, role, org_id) VALUES
    ('20000000-0000-4000-8000-000000000001', 'Aarav Sharma',      'admin',      '10000000-0000-4000-8000-000000000001'),
    ('20000000-0000-4000-8000-000000000002', 'Priya Nair',        'pilot',      '10000000-0000-4000-8000-000000000001'),
    ('20000000-0000-4000-8000-000000000003', 'Rohan Verma',       'technician', '10000000-0000-4000-8000-000000000001'),
    ('20000000-0000-4000-8000-000000000004', 'Ananya Iyer',       'operator',   '10000000-0000-4000-8000-000000000002'),
    ('20000000-0000-4000-8000-000000000005', 'Vikram Patel',      'pilot',      '10000000-0000-4000-8000-000000000002'),
    ('20000000-0000-4000-8000-000000000006', 'Meera Krishnan',    'admin',      '10000000-0000-4000-8000-000000000003'),
    ('20000000-0000-4000-8000-000000000007', 'Siddharth Joshi',   'pilot',      '10000000-0000-4000-8000-000000000003'),
    ('20000000-0000-4000-8000-000000000008', 'Kavya Reddy',       'technician', '10000000-0000-4000-8000-000000000004'),
    ('20000000-0000-4000-8000-000000000009', 'Arjun Mehta',       'operator',   '10000000-0000-4000-8000-000000000004'),
    ('20000000-0000-4000-8000-000000000010', 'Neha Kulkarni',     'pilot',      '10000000-0000-4000-8000-000000000005'),
    ('20000000-0000-4000-8000-000000000011', 'Devansh Gupta',     'viewer',     '10000000-0000-4000-8000-000000000005'),
    ('20000000-0000-4000-8000-000000000012', 'Ishaan Deshmukh',   'pilot',      '10000000-0000-4000-8000-000000000006')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO drones (drone_id, model, serial_no, status, org_id) VALUES
    ('30000000-0000-4000-8000-000000000001', 'DJI Matrice 350 RTK',       'SN-M350-884101', 'in_flight',   '10000000-0000-4000-8000-000000000001'),
    ('30000000-0000-4000-8000-000000000002', 'DJI Mavic 3 Enterprise',    'SN-M3E-884102',  'available',   '10000000-0000-4000-8000-000000000001'),
    ('30000000-0000-4000-8000-000000000003', 'senseFly eBee X',           'SN-EBX-884103',  'maintenance', '10000000-0000-4000-8000-000000000001'),
    ('30000000-0000-4000-8000-000000000004', 'Skydio X10',                'SN-SX10-772201', 'in_flight',   '10000000-0000-4000-8000-000000000002'),
    ('30000000-0000-4000-8000-000000000005', 'DJI Matrice 30T',           'SN-M30T-772202', 'available',   '10000000-0000-4000-8000-000000000002'),
    ('30000000-0000-4000-8000-000000000006', 'Autel EVO Max 4T',          'SN-AEM4-772203', 'maintenance', '10000000-0000-4000-8000-000000000002'),
    ('30000000-0000-4000-8000-000000000007', 'DJI Agras T40',             'SN-AGT40-663301','available',   '10000000-0000-4000-8000-000000000003'),
    ('30000000-0000-4000-8000-000000000008', 'DJI Mavic 3 Multispectral', 'SN-M3M-663302',  'in_flight',   '10000000-0000-4000-8000-000000000003'),
    ('30000000-0000-4000-8000-000000000009', 'WingtraOne Gen II',         'SN-WG2-554401',  'available',   '10000000-0000-4000-8000-000000000004'),
    ('30000000-0000-4000-8000-000000000010', 'ideaForge SWITCH UAV',      'SN-IFSW-554402', 'maintenance', '10000000-0000-4000-8000-000000000004'),
    ('30000000-0000-4000-8000-000000000011', 'Quantum Trinity F90+',      'SN-QTF9-445501', 'available',   '10000000-0000-4000-8000-000000000005'),
    ('30000000-0000-4000-8000-000000000012', 'DJI Matrice 300 RTK',       'SN-M300-445502', 'retired',     '10000000-0000-4000-8000-000000000005'),
    ('30000000-0000-4000-8000-000000000013', 'Freefly Astro Map',         'SN-FFAM-336601', 'available',   '10000000-0000-4000-8000-000000000006'),
    ('30000000-0000-4000-8000-000000000014', 'DJI Matrice 350 RTK',       'SN-M350-336602', 'available',   '10000000-0000-4000-8000-000000000006')
ON CONFLICT (drone_id) DO NOTHING;

INSERT INTO maintenance_logs (maint_id, maint_type, description, "timestamp", drone_id, user_id) VALUES
    ('40000000-0000-4000-8000-000000000001', 'calibration',     'IMU and compass recalibration after coastal survey.',         now() - interval '14 days', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003'),
    ('40000000-0000-4000-8000-000000000002', 'repair',          'Replaced starboard propeller arm and motor ESC.',             now() - interval '2 days',  '30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003'),
    ('40000000-0000-4000-8000-000000000003', 'battery_service', 'TB65 battery cycle test and cell balance check.',             now() - interval '10 days', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003'),
    ('40000000-0000-4000-8000-000000000004', 'firmware_update', 'Updated flight controller firmware to v07.01.1003.',          now() - interval '8 days',  '30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004'),
    ('40000000-0000-4000-8000-000000000005', 'inspection',      'Gimbal vibration damper inspection and cleaning.',            now() - interval '1 day',   '30000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000008'),
    ('40000000-0000-4000-8000-000000000006', 'routine',         '50-hour airframe torque check and rotor swap.',              now() - interval '18 days', '30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000008'),
    ('40000000-0000-4000-8000-000000000007', 'calibration',     'Multispectral sensor radiometric calibration.',               now() - interval '6 days',  '30000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000007'),
    ('40000000-0000-4000-8000-000000000008', 'repair',          'Pitot tube replacement and airspeed sensor test.',            now() - interval '3 days',  '30000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000008'),
    ('40000000-0000-4000-8000-000000000009', 'routine',         'Pre-monsoon waterproofing seal verification.',                now() - interval '12 days', '30000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000010'),
    ('40000000-0000-4000-8000-000000000010', 'inspection',      'End-of-life airframe fatigue assessment.',                  now() - interval '30 days', '30000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000003'),
    ('40000000-0000-4000-8000-000000000011', 'firmware_update', 'RTK base-station link firmware patch.',                     now() - interval '5 days',  '30000000-0000-4000-8000-000000000013', '20000000-0000-4000-8000-000000000012'),
    ('40000000-0000-4000-8000-000000000012', 'battery_service', 'Smart battery storage discharge and health report.',          now() - interval '4 days',  '30000000-0000-4000-8000-000000000014', '20000000-0000-4000-8000-000000000012')
ON CONFLICT (maint_id) DO NOTHING;

INSERT INTO sites (site_id, site_name, user_id) VALUES
    ('50000000-0000-4000-8000-000000000001', 'Bengalur Outer Ring Corridor',  '20000000-0000-4000-8000-000000000002'),
    ('50000000-0000-4000-8000-000000000002', 'Pune Solar Park Sector B',       '20000000-0000-4000-8000-000000000002'),
    ('50000000-0000-4000-8000-000000000003', 'Mumbai Nhava Sheva Terminal',    '20000000-0000-4000-8000-000000000005'),
    ('50000000-0000-4000-8000-000000000004', 'Hyderabad Pharma Grid',          '20000000-0000-4000-8000-000000000004'),
    ('50000000-0000-4000-8000-000000000005', 'Nashik Vineyard Block 4',        '20000000-0000-4000-8000-000000000007'),
    ('50000000-0000-4000-8000-000000000006', 'Kochi Coastal Erosion Zone',     '20000000-0000-4000-8000-000000000010'),
    ('50000000-0000-4000-8000-000000000007', 'Dhanbad Open-Cast Pit 2',        '20000000-0000-4000-8000-000000000012'),
    ('50000000-0000-4000-8000-000000000008', 'Chennai Transmission Line 400kV','20000000-0000-4000-8000-000000000005'),
    ('50000000-0000-4000-8000-000000000009', 'Jaipur Logistics Hub',           '20000000-0000-4000-8000-000000000009'),
    ('50000000-0000-4000-8000-000000000010', 'Nagpur Agro Research Plot',      '20000000-0000-4000-8000-000000000007')
ON CONFLICT (site_id) DO NOTHING;

INSERT INTO mission_templates (template_id, pattern_type, default_speed_mps, default_overlap_pct, camera_oblique_deg, user_id) VALUES
    ('60000000-0000-4000-8000-000000000001', 'grid',       10.00, 75.00,  0.00, '20000000-0000-4000-8000-000000000001'),
    ('60000000-0000-4000-8000-000000000002', 'crosshatch',  8.50, 80.00,-30.00, '20000000-0000-4000-8000-000000000002'),
    ('60000000-0000-4000-8000-000000000003', 'corridor',   12.00, 70.00,-15.00, '20000000-0000-4000-8000-000000000004'),
    ('60000000-0000-4000-8000-000000000004', 'orbit',       6.00, 65.00,-45.00, '20000000-0000-4000-8000-000000000005'),
    ('60000000-0000-4000-8000-000000000005', 'perimeter',   9.00, 60.00,-20.00, '20000000-0000-4000-8000-000000000006'),
    ('60000000-0000-4000-8000-000000000006', 'grid',       14.00, 85.00,  0.00, '20000000-0000-4000-8000-000000000007'),
    ('60000000-0000-4000-8000-000000000007', 'crosshatch',  7.50, 82.50,-35.00, '20000000-0000-4000-8000-000000000010'),
    ('60000000-0000-4000-8000-000000000008', 'manual',      5.00, 50.00,-10.00, '20000000-0000-4000-8000-000000000012')
ON CONFLICT (template_id) DO NOTHING;

INSERT INTO missions (mission_id, status, start_time, end_time, drone_id, site_id, user_id, template_id) VALUES
    ('70000000-0000-4000-8000-000000000001', 'active',    now() - interval '25 minutes', NULL,                          '30000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000003'),
    ('70000000-0000-4000-8000-000000000002', 'active',    now() - interval '15 minutes', NULL,                          '30000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000002'),
    ('70000000-0000-4000-8000-000000000003', 'active',    now() - interval '10 minutes', NULL,                          '30000000-0000-4000-8000-000000000008', '50000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000006'),
    ('70000000-0000-4000-8000-000000000004', 'completed', now() - interval '2 days',     now() - interval '2 days' + interval '42 minutes', '30000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001'),
    ('70000000-0000-4000-8000-000000000005', 'completed', now() - interval '3 days',     now() - interval '3 days' + interval '35 minutes', '30000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000003'),
    ('70000000-0000-4000-8000-000000000006', 'completed', now() - interval '5 days',     now() - interval '5 days' + interval '50 minutes', '30000000-0000-4000-8000-000000000011', '50000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000010', '60000000-0000-4000-8000-000000000007'),
    ('70000000-0000-4000-8000-000000000007', 'completed', now() - interval '7 days',     now() - interval '7 days' + interval '38 minutes', '30000000-0000-4000-8000-000000000013', '50000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000012', '60000000-0000-4000-8000-000000000002'),
    ('70000000-0000-4000-8000-000000000008', 'completed', now() - interval '9 days',     now() - interval '9 days' + interval '29 minutes', '30000000-0000-4000-8000-000000000009', '50000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000009', '60000000-0000-4000-8000-000000000001'),
    ('70000000-0000-4000-8000-000000000009', 'aborted',   now() - interval '4 days',     now() - interval '4 days' + interval '12 minutes', '30000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000004'),
    ('70000000-0000-4000-8000-000000000010', 'planned',   now() + interval '1 day',      NULL,                          '30000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001'),
    ('70000000-0000-4000-8000-000000000011', 'planned',   now() + interval '2 days',     NULL,                          '30000000-0000-4000-8000-000000000007', '50000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000005'),
    ('70000000-0000-4000-8000-000000000012', 'planned',   now() + interval '3 days',     NULL,                          '30000000-0000-4000-8000-000000000014', '50000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000012', '60000000-0000-4000-8000-000000000008'),
    ('70000000-0000-4000-8000-000000000013', 'cancelled', now() - interval '6 days',     NULL,                          '30000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000009', '60000000-0000-4000-8000-000000000001'),
    ('70000000-0000-4000-8000-000000000014', 'completed', now() - interval '11 days',    now() - interval '11 days' + interval '44 minutes', '30000000-0000-4000-8000-000000000011', '50000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000010', '60000000-0000-4000-8000-000000000007')
ON CONFLICT (mission_id) DO NOTHING;

INSERT INTO waypoints (mission_id, wp_seq, latitude, longitude, alt_agl) VALUES
    ('70000000-0000-4000-8000-000000000001', 1, 12.971599, 77.594563,  80.00),
    ('70000000-0000-4000-8000-000000000001', 2, 12.973210, 77.596100,  85.00),
    ('70000000-0000-4000-8000-000000000001', 3, 12.975040, 77.598420,  85.00),
    ('70000000-0000-4000-8000-000000000001', 4, 12.976890, 77.600150,  80.00),
    ('70000000-0000-4000-8000-000000000002', 1, 18.950120, 72.948210,  60.00),
    ('70000000-0000-4000-8000-000000000002', 2, 18.951400, 72.949850,  65.00),
    ('70000000-0000-4000-8000-000000000002', 3, 18.952900, 72.951200,  65.00),
    ('70000000-0000-4000-8000-000000000003', 1, 19.997453, 73.789802,  45.00),
    ('70000000-0000-4000-8000-000000000003', 2, 19.998900, 73.791100,  45.00),
    ('70000000-0000-4000-8000-000000000003', 3, 20.000250, 73.792400,  45.00),
    ('70000000-0000-4000-8000-000000000004', 1, 18.520430, 73.856743, 100.00),
    ('70000000-0000-4000-8000-000000000004', 2, 18.522100, 73.858900, 100.00),
    ('70000000-0000-4000-8000-000000000005', 1, 13.082680, 80.270718, 120.00),
    ('70000000-0000-4000-8000-000000000005', 2, 13.085100, 80.273400, 120.00),
    ('70000000-0000-4000-8000-000000000006', 1,  9.931233, 76.267304,  90.00),
    ('70000000-0000-4000-8000-000000000006', 2,  9.933400, 76.269100,  90.00),
    ('70000000-0000-4000-8000-000000000007', 1, 23.795653, 86.430386, 110.00),
    ('70000000-0000-4000-8000-000000000007', 2, 23.797200, 86.432100, 115.00)
ON CONFLICT (mission_id, wp_seq) DO NOTHING;

INSERT INTO telemetry_logs (log_id, mission_id, ts, battery_pct) VALUES
    ('80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', now() - interval '24 minutes', 98.50),
    ('80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', now() - interval '18 minutes', 86.20),
    ('80000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', now() - interval '10 minutes', 71.40),
    ('80000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000001', now() - interval '2 minutes',  54.80),
    ('80000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000002', now() - interval '14 minutes', 95.00),
    ('80000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000002', now() - interval '7 minutes',  81.30),
    ('80000000-0000-4000-8000-000000000007', '70000000-0000-4000-8000-000000000002', now() - interval '1 minute',   68.90),
    ('80000000-0000-4000-8000-000000000008', '70000000-0000-4000-8000-000000000003', now() - interval '9 minutes',  97.00),
    ('80000000-0000-4000-8000-000000000009', '70000000-0000-4000-8000-000000000003', now() - interval '3 minutes',  82.50),
    ('80000000-0000-4000-8000-000000000010', '70000000-0000-4000-8000-000000000004', now() - interval '2 days',     99.00),
    ('80000000-0000-4000-8000-000000000011', '70000000-0000-4000-8000-000000000004', now() - interval '2 days' + interval '40 minutes', 28.40),
    ('80000000-0000-4000-8000-000000000012', '70000000-0000-4000-8000-000000000005', now() - interval '3 days',     96.00),
    ('80000000-0000-4000-8000-000000000013', '70000000-0000-4000-8000-000000000005', now() - interval '3 days' + interval '34 minutes', 34.10),
    ('80000000-0000-4000-8000-000000000014', '70000000-0000-4000-8000-000000000006', now() - interval '5 days',     98.00),
    ('80000000-0000-4000-8000-000000000015', '70000000-0000-4000-8000-000000000006', now() - interval '5 days' + interval '48 minutes', 22.70),
    ('80000000-0000-4000-8000-000000000016', '70000000-0000-4000-8000-000000000009', now() - interval '4 days',     94.00),
    ('80000000-0000-4000-8000-000000000017', '70000000-0000-4000-8000-000000000009', now() - interval '4 days' + interval '11 minutes', 63.20),
    ('80000000-0000-4000-8000-000000000018', '70000000-0000-4000-8000-000000000007', now() - interval '7 days' + interval '37 minutes', 31.00)
ON CONFLICT (log_id) DO NOTHING;

INSERT INTO safety_events (event_id, mission_id, time_stamp, event_type, severity, details) VALUES
    ('90000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', now() - interval '12 minutes', 'wind_gust',         'medium',   'Crosswind gust of 11.4 m/s detected at 85m AGL; speed auto-adjusted.'),
    ('90000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', now() - interval '6 minutes',  'signal_degradation','low',      'Brief OcuSync RSSI dip near container crane; link recovered in 2s.'),
    ('90000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000009', now() - interval '4 days' + interval '10 minutes', 'gimbal_fault', 'high', 'Gimbal motor overload triggered emergency RTL and mission abort.'),
    ('90000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000004', now() - interval '2 days' + interval '38 minutes', 'low_battery',  'medium', 'Battery reached 30% RTH threshold; drone returned safely.'),
    ('90000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000005', now() - interval '3 days' + interval '15 minutes', 'emi_warning',  'high', 'High-voltage 400kV EMI spike; compass switched to RTK heading.'),
    ('90000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000006', now() - interval '5 days' + interval '46 minutes', 'low_battery',  'high', 'Battery dropped to 22.7% during coastal headwind return leg.'),
    ('90000000-0000-4000-8000-000000000007', '70000000-0000-4000-8000-000000000003', now() - interval '4 minutes',  'obstacle_avoidance','low',     'Tree canopy obstacle detected at 45m; lateral bypass executed.'),
    ('90000000-0000-4000-8000-000000000008', '70000000-0000-4000-8000-000000000007', now() - interval '7 days' + interval '20 minutes', 'geofence_near','medium', 'Approached 15m of Pit-2 eastern geofence boundary.'),
    ('90000000-0000-4000-8000-000000000009', '70000000-0000-4000-8000-000000000008', now() - interval '9 days' + interval '14 minutes', 'bird_proximity','low',   'Avian activity detected by forward vision sensor; paused 5s.'),
    ('90000000-0000-4000-8000-000000000010', '70000000-0000-4000-8000-000000000009', now() - interval '4 days' + interval '11 minutes', 'critical_rtl', 'critical','Automated Return-To-Launch engaged after sensor fault.'),
    ('90000000-0000-4000-8000-000000000011', '70000000-0000-4000-8000-000000000014', now() - interval '11 days' + interval '22 minutes','rtk_float',    'low',    'RTK temporarily downgraded to FLOAT for 8 seconds.'),
    ('90000000-0000-4000-8000-000000000012', '70000000-0000-4000-8000-000000000001', now() - interval '5 minutes',  'altitude_drift',    'low',    'Barometric pressure shift caused +1.2m AGL correction.')
ON CONFLICT (event_id) DO NOTHING;

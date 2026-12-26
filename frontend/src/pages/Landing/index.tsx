import CairnAgentsLanding from '@/components/landing/CairnAgentsLanding'

export function LandingPage() {
  return (
    <CairnAgentsLanding
      brand="AeroDBMS"
      palette={{
        bg: '#f7f7f5',
        night: '#0c0d0d',
        accent: '#15803d',
        agent: '#0f7c6e',
        ridges: ['#c9d3dc', '#e7d9cc', '#a9b8b4', '#86998f', '#5f776c', '#3c5148'],
      }}
      nav={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Drones', href: '/drones' },
        { label: 'Missions', href: '/missions' },
        { label: 'Telemetry', href: '/telemetry' },
      ]}
      login={{ label: 'Settings', href: '/settings' }}
      action={{ label: 'Open Console', href: '/dashboard' }}
      announcement={{ label: 'PostgreSQL + Supabase DBMS · 10 Relational Entities', href: '/dashboard' }}
      title={'Drone fleet control\nwithout blind spots.'}
      subtitle="Organisations, pilots, UAV airframes, mission templates, waypoints, telemetry, and safety events — unified in one relational Supabase PostgreSQL system."
      primaryAction={{ label: 'Launch Fleet Console', href: '/dashboard' }}
      liveCalls={null}
      canvas={null}
      call={null}
      quotes={null}
      scenarios={[
        {
          label: 'Active Mission',
          alert: 'DJI Matrice 350 RTK dispatched on Bengaluru Outer Ring Corridor (4 waypoints, 85m AGL).',
          reply: 'Telemetry stream active. Battery at 71.4%, RTK lock nominal, zero geofence violations.',
          replyLink: { label: 'Open Missions', href: '/missions' },
          voice: 'Telemetry & waypoints synced to PostgreSQL.',
        },
        {
          label: 'Safety Event',
          alert: 'Crosswind gust of 11.4 m/s detected at 85m AGL on Mission #70000001.',
          reply: 'Safety event logged with MEDIUM severity. Cruise speed auto-adjusted per mission template.',
          replyLink: { label: 'View Safety Events', href: '/safety-events' },
          voice: 'Automated safety audit recorded.',
        },
        {
          label: 'Maintenance',
          alert: 'senseFly eBee X flagged for starboard propeller arm & motor ESC repair.',
          reply: 'Drone status locked to MAINTENANCE. Excluded from active mission dispatch until cleared.',
          replyLink: { label: 'Inspect Maintenance', href: '/maintenance' },
          voice: 'Fleet airworthiness enforced.',
        },
      ]}
      logosLabel="Built for UAV operations across"
      logos={[
        { name: 'AeroSurvey', style: 'serif' },
        { name: 'SkyGrid', style: 'heavy' },
        { name: 'TerraMap', style: 'round' },
        { name: 'VayuDynamics', style: 'mono' },
        { name: 'HorizonGuard', style: 'badge' },
        { name: 'ApexMining', style: 'serif' },
      ]}
      stats={{
        kicker: 'RELATIONAL ARCHITECTURE',
        title: 'Engineered for deterministic flight data.',
        items: [
          { value: 10, label: 'Relational Entities' },
          { value: 34, label: 'B-Tree Indexes' },
          { value: 18, label: 'Integrity Constraints' },
          { value: 0, label: 'Custom Backend Servers' },
        ],
      }}
      cta={{
        kicker: 'READY FOR DISPATCH',
        title: 'Manage every airframe, site, and waypoint.',
        text: 'Jump straight into the AeroDBMS console to create organisations, register drones, plan missions, and monitor telemetry.',
        action: 'Open Fleet Console',
        actionHref: '/dashboard',
        assurances: ['Supabase PostgreSQL', 'Row Level Security', 'Composite Waypoint Keys'],
      }}
      footer={{
        tagline: 'Drone Management System · Academic DBMS Project',
        note: 'PostgreSQL · Supabase · React',
        columns: [
          {
            title: 'Fleet',
            links: [
              { label: 'Dashboard', href: '/dashboard' },
              { label: 'Organisations', href: '/organisations' },
              { label: 'Users', href: '/users' },
              { label: 'Drones', href: '/drones' },
            ],
          },
          {
            title: 'Operations',
            links: [
              { label: 'Missions', href: '/missions' },
              { label: 'Mission Templates', href: '/mission-templates' },
              { label: 'Sites', href: '/sites' },
              { label: 'Waypoints', href: '/waypoints' },
            ],
          },
          {
            title: 'Reliability',
            links: [
              { label: 'Maintenance', href: '/maintenance' },
              { label: 'Telemetry', href: '/telemetry' },
              { label: 'Safety Events', href: '/safety-events' },
              { label: 'Settings', href: '/settings' },
            ],
          },
        ],
      }}
      onTalk={() => {
        window.location.href = '/dashboard'
      }}
    />
  )
}

import cors from 'cors'
import express from 'express'
import { query } from './db.js'

const app = express()
const port = Number(process.env.PORT || 4000)

app.use(cors())
app.use(express.json())

function parsePagination(req) {
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.max(1, Math.min(Number(req.query.pageSize) || 10, 100))
  const offset = (page - 1) * pageSize
  return { page, pageSize, offset }
}

function resolveSort(req, allowedColumns, defaultColumn = 'created_at', defaultOrder = 'DESC') {
  const rawBy = String(req.query.sortBy || defaultColumn)
  const col = allowedColumns[rawBy] || allowedColumns[defaultColumn] || defaultColumn
  const rawOrder = String(req.query.sortOrder || defaultOrder).toUpperCase()
  const dir = rawOrder === 'ASC' ? 'ASC' : rawOrder === 'DESC' ? 'DESC' : defaultOrder
  return `${col} ${dir}`
}

function buildPaginated(rows, totalCount, page, pageSize) {
  return {
    data: rows,
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  }
}

function sendError(res, err) {
  const pgClientCodes = new Set(['22P02', '23502', '23503', '23505', '23514'])
  const status = err?.code && pgClientCodes.has(err.code) ? 400 : 500
  res.status(status).json({ error: err?.message || 'Internal server error' })
}

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1')
    res.json({ ok: true, database: 'connected' })
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- DASHBOARD ----------------
app.get('/api/dashboard', async (_req, res) => {
  try {
    const [
      orgCount,
      userCount,
      droneCount,
      droneStatuses,
      missionStatuses,
      recentMissions,
      recentEvents,
    ] = await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM organisations'),
      query('SELECT COUNT(*)::int AS count FROM users'),
      query('SELECT COUNT(*)::int AS count FROM drones'),
      query('SELECT status, COUNT(*)::int AS count FROM drones GROUP BY status'),
      query('SELECT status, COUNT(*)::int AS count FROM missions GROUP BY status'),
      query(`
        SELECT m.mission_id, m.status, m.start_time, m.end_time, m.drone_id, m.site_id, m.user_id, m.template_id, m.created_at,
               json_build_object('drone_id', d.drone_id, 'model', d.model, 'serial_no', d.serial_no) AS drones,
               json_build_object('site_id', s.site_id, 'site_name', s.site_name) AS sites
        FROM missions m
        LEFT JOIN drones d ON d.drone_id = m.drone_id
        LEFT JOIN sites s ON s.site_id = m.site_id
        ORDER BY m.created_at DESC
        LIMIT 5
      `),
      query(`
        SELECT event_id, mission_id, time_stamp, event_type, severity, details
        FROM safety_events
        ORDER BY time_stamp DESC
        LIMIT 5
      `),
    ])

    const droneMap = new Map(droneStatuses.rows.map((r) => [r.status, r.count]))
    const missionMap = new Map(missionStatuses.rows.map((r) => [r.status, r.count]))

    const droneStatusCounts = ['available', 'in_flight', 'maintenance', 'retired'].map((status) => ({
      status,
      count: droneMap.get(status) ?? 0,
    }))
    const missionStatusCounts = ['planned', 'active', 'completed', 'aborted', 'cancelled'].map((status) => ({
      status,
      count: missionMap.get(status) ?? 0,
    }))

    res.json({
      totalOrganisations: orgCount.rows[0].count,
      totalUsers: userCount.rows[0].count,
      totalDrones: droneCount.rows[0].count,
      activeMissions: missionMap.get('active') ?? 0,
      completedMissions: missionMap.get('completed') ?? 0,
      dronesRequiringMaintenance: droneMap.get('maintenance') ?? 0,
      droneStatusCounts,
      missionStatusCounts,
      recentMissions: recentMissions.rows,
      recentSafetyEvents: recentEvents.rows,
    })
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- ORGANISATIONS ----------------
app.get('/api/organisations', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      org_name: 'org_name',
      contact_email: 'contact_email',
      created_at: 'created_at',
    })
    const params = []
    let where = ''
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      where = `WHERE org_name ILIKE $1 OR contact_email ILIKE $1`
    }
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM organisations ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT org_id, org_name, contact_email, created_at
       FROM organisations ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/organisations/options', async (_req, res) => {
  try {
    const { rows } = await query('SELECT org_id, org_name FROM organisations ORDER BY org_name ASC')
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/organisations/:id/details', async (req, res) => {
  try {
    const [usersRes, dronesRes] = await Promise.all([
      query('SELECT user_id, name, role, org_id, created_at FROM users WHERE org_id = $1 ORDER BY name ASC', [
        req.params.id,
      ]),
      query(
        'SELECT drone_id, model, serial_no, status, org_id, created_at FROM drones WHERE org_id = $1 ORDER BY model ASC',
        [req.params.id],
      ),
    ])
    res.json({ users: usersRes.rows, drones: dronesRes.rows })
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/organisations', async (req, res) => {
  try {
    const { org_name, contact_email } = req.body
    const { rows } = await query(
      `INSERT INTO organisations (org_name, contact_email)
       VALUES ($1, $2)
       RETURNING org_id, org_name, contact_email, created_at`,
      [org_name, contact_email],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/organisations/:id', async (req, res) => {
  try {
    const { org_name, contact_email } = req.body
    const { rows } = await query(
      `UPDATE organisations SET org_name = $1, contact_email = $2
       WHERE org_id = $3
       RETURNING org_id, org_name, contact_email, created_at`,
      [org_name, contact_email, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Organisation not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/organisations/:id', async (req, res) => {
  try {
    await query('DELETE FROM organisations WHERE org_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- USERS ----------------
app.get('/api/users', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      name: 'u.name',
      role: 'u.role',
      created_at: 'u.created_at',
    }, 'created_at')
    const conditions = []
    const params = []
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      conditions.push(`u.name ILIKE $${params.length}`)
    }
    if (req.query.role) {
      params.push(req.query.role)
      conditions.push(`u.role = $${params.length}`)
    }
    if (req.query.orgId) {
      params.push(req.query.orgId)
      conditions.push(`u.org_id = $${params.length}`)
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM users u ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT u.user_id, u.name, u.role, u.org_id, u.created_at,
              json_build_object('org_id', o.org_id, 'org_name', o.org_name) AS organisations
       FROM users u
       LEFT JOIN organisations o ON o.org_id = u.org_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/users/options', async (_req, res) => {
  try {
    const { rows } = await query('SELECT user_id, name, role FROM users ORDER BY name ASC')
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/users', async (req, res) => {
  try {
    const { name, role, org_id } = req.body
    const { rows } = await query(
      `INSERT INTO users (name, role, org_id)
       VALUES ($1, $2, $3)
       RETURNING user_id, name, role, org_id, created_at`,
      [name, role, org_id],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/users/:id', async (req, res) => {
  try {
    const { name, role, org_id } = req.body
    const { rows } = await query(
      `UPDATE users SET name = $1, role = $2, org_id = $3
       WHERE user_id = $4
       RETURNING user_id, name, role, org_id, created_at`,
      [name, role, org_id, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'User not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/users/:id', async (req, res) => {
  try {
    await query('DELETE FROM users WHERE user_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- DRONES ----------------
app.get('/api/drones', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      model: 'd.model',
      serial_no: 'd.serial_no',
      status: 'd.status',
      created_at: 'd.created_at',
    })
    const conditions = []
    const params = []
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      conditions.push(`(d.model ILIKE $${params.length} OR d.serial_no ILIKE $${params.length})`)
    }
    if (req.query.status) {
      params.push(req.query.status)
      conditions.push(`d.status = $${params.length}`)
    }
    if (req.query.orgId) {
      params.push(req.query.orgId)
      conditions.push(`d.org_id = $${params.length}`)
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM drones d ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT d.drone_id, d.model, d.serial_no, d.status, d.org_id, d.created_at,
              json_build_object('org_id', o.org_id, 'org_name', o.org_name) AS organisations
       FROM drones d
       LEFT JOIN organisations o ON o.org_id = d.org_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/drones/options', async (_req, res) => {
  try {
    const { rows } = await query('SELECT drone_id, model, serial_no, status FROM drones ORDER BY model ASC')
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/drones/:id/maintenance', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT m.maint_id, m.maint_type, m.description, m."timestamp", m.drone_id, m.user_id, m.created_at,
              CASE WHEN u.user_id IS NULL THEN NULL ELSE json_build_object('user_id', u.user_id, 'name', u.name) END AS users
       FROM maintenance_logs m
       LEFT JOIN users u ON u.user_id = m.user_id
       WHERE m.drone_id = $1
       ORDER BY m."timestamp" DESC`,
      [req.params.id],
    )
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/drones', async (req, res) => {
  try {
    const { model, serial_no, status, org_id } = req.body
    const { rows } = await query(
      `INSERT INTO drones (model, serial_no, status, org_id)
       VALUES ($1, $2, $3, $4)
       RETURNING drone_id, model, serial_no, status, org_id, created_at`,
      [model, serial_no, status, org_id],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/drones/:id', async (req, res) => {
  try {
    const { model, serial_no, status, org_id } = req.body
    const { rows } = await query(
      `UPDATE drones SET model = $1, serial_no = $2, status = $3, org_id = $4
       WHERE drone_id = $5
       RETURNING drone_id, model, serial_no, status, org_id, created_at`,
      [model, serial_no, status, org_id, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Drone not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/drones/:id', async (req, res) => {
  try {
    await query('DELETE FROM drones WHERE drone_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- MAINTENANCE LOGS ----------------
app.get('/api/maintenance', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      maint_type: 'm.maint_type',
      timestamp: 'm."timestamp"',
      created_at: 'm.created_at',
    }, 'timestamp')
    const conditions = []
    const params = []
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      conditions.push(`m.description ILIKE $${params.length}`)
    }
    if (req.query.droneId) {
      params.push(req.query.droneId)
      conditions.push(`m.drone_id = $${params.length}`)
    }
    if (req.query.maintType) {
      params.push(req.query.maintType)
      conditions.push(`m.maint_type = $${params.length}`)
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM maintenance_logs m ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT m.maint_id, m.maint_type, m.description, m."timestamp", m.drone_id, m.user_id, m.created_at,
              json_build_object('drone_id', d.drone_id, 'model', d.model, 'serial_no', d.serial_no) AS drones,
              CASE WHEN u.user_id IS NULL THEN NULL ELSE json_build_object('user_id', u.user_id, 'name', u.name) END AS users
       FROM maintenance_logs m
       LEFT JOIN drones d ON d.drone_id = m.drone_id
       LEFT JOIN users u ON u.user_id = m.user_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/maintenance', async (req, res) => {
  try {
    const { maint_type, description, timestamp, drone_id, user_id } = req.body
    const { rows } = await query(
      `INSERT INTO maintenance_logs (maint_type, description, "timestamp", drone_id, user_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING maint_id, maint_type, description, "timestamp", drone_id, user_id, created_at`,
      [maint_type, description, timestamp, drone_id, user_id || null],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/maintenance/:id', async (req, res) => {
  try {
    const { maint_type, description, timestamp, drone_id, user_id } = req.body
    const { rows } = await query(
      `UPDATE maintenance_logs SET maint_type = $1, description = $2, "timestamp" = $3, drone_id = $4, user_id = $5
       WHERE maint_id = $6
       RETURNING maint_id, maint_type, description, "timestamp", drone_id, user_id, created_at`,
      [maint_type, description, timestamp, drone_id, user_id || null, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Maintenance log not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/maintenance/:id', async (req, res) => {
  try {
    await query('DELETE FROM maintenance_logs WHERE maint_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- SITES ----------------
app.get('/api/sites', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      site_name: 's.site_name',
      created_at: 's.created_at',
    })
    const params = []
    let where = ''
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      where = `WHERE s.site_name ILIKE $1`
    }
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM sites s ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT s.site_id, s.site_name, s.user_id, s.created_at,
              json_build_object('user_id', u.user_id, 'name', u.name) AS users
       FROM sites s
       LEFT JOIN users u ON u.user_id = s.user_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/sites/options', async (_req, res) => {
  try {
    const { rows } = await query('SELECT site_id, site_name FROM sites ORDER BY site_name ASC')
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/sites/:id/missions', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT m.mission_id, m.status, m.start_time, m.end_time, m.drone_id, m.site_id, m.user_id, m.template_id, m.created_at,
              json_build_object('drone_id', d.drone_id, 'model', d.model, 'serial_no', d.serial_no) AS drones
       FROM missions m
       LEFT JOIN drones d ON d.drone_id = m.drone_id
       WHERE m.site_id = $1
       ORDER BY m.created_at DESC`,
      [req.params.id],
    )
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/sites', async (req, res) => {
  try {
    const { site_name, user_id } = req.body
    const { rows } = await query(
      `INSERT INTO sites (site_name, user_id)
       VALUES ($1, $2)
       RETURNING site_id, site_name, user_id, created_at`,
      [site_name, user_id],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/sites/:id', async (req, res) => {
  try {
    const { site_name, user_id } = req.body
    const { rows } = await query(
      `UPDATE sites SET site_name = $1, user_id = $2
       WHERE site_id = $3
       RETURNING site_id, site_name, user_id, created_at`,
      [site_name, user_id, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Site not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/sites/:id', async (req, res) => {
  try {
    await query('DELETE FROM sites WHERE site_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- MISSION TEMPLATES ----------------
app.get('/api/mission-templates', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      pattern_type: 't.pattern_type',
      default_speed_mps: 't.default_speed_mps',
      default_overlap_pct: 't.default_overlap_pct',
      camera_oblique_deg: 't.camera_oblique_deg',
      created_at: 't.created_at',
    })
    const conditions = []
    const params = []
    if (req.query.patternType) {
      params.push(req.query.patternType)
      conditions.push(`t.pattern_type = $${params.length}`)
    }
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      conditions.push(`t.pattern_type ILIKE $${params.length}`)
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM mission_templates t ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT t.template_id, t.pattern_type, t.default_speed_mps::float8, t.default_overlap_pct::float8,
              t.camera_oblique_deg::float8, t.user_id, t.created_at,
              json_build_object('user_id', u.user_id, 'name', u.name) AS users
       FROM mission_templates t
       LEFT JOIN users u ON u.user_id = t.user_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/mission-templates/options', async (_req, res) => {
  try {
    const { rows } = await query(
      'SELECT template_id, pattern_type, default_speed_mps::float8 FROM mission_templates ORDER BY pattern_type ASC',
    )
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/mission-templates', async (req, res) => {
  try {
    const { pattern_type, default_speed_mps, default_overlap_pct, camera_oblique_deg, user_id } = req.body
    const { rows } = await query(
      `INSERT INTO mission_templates (pattern_type, default_speed_mps, default_overlap_pct, camera_oblique_deg, user_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING template_id, pattern_type, default_speed_mps::float8, default_overlap_pct::float8, camera_oblique_deg::float8, user_id, created_at`,
      [pattern_type, default_speed_mps, default_overlap_pct, camera_oblique_deg, user_id],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/mission-templates/:id', async (req, res) => {
  try {
    const { pattern_type, default_speed_mps, default_overlap_pct, camera_oblique_deg, user_id } = req.body
    const { rows } = await query(
      `UPDATE mission_templates
       SET pattern_type = $1, default_speed_mps = $2, default_overlap_pct = $3, camera_oblique_deg = $4, user_id = $5
       WHERE template_id = $6
       RETURNING template_id, pattern_type, default_speed_mps::float8, default_overlap_pct::float8, camera_oblique_deg::float8, user_id, created_at`,
      [pattern_type, default_speed_mps, default_overlap_pct, camera_oblique_deg, user_id, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Mission template not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/mission-templates/:id', async (req, res) => {
  try {
    await query('DELETE FROM mission_templates WHERE template_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- MISSIONS ----------------
app.get('/api/missions', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, {
      status: 'm.status',
      start_time: 'm.start_time',
      end_time: 'm.end_time',
      created_at: 'm.created_at',
    })
    const params = []
    let where = ''
    if (req.query.status) {
      params.push(req.query.status)
      where = `WHERE m.status = $1`
    }
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM missions m ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT m.mission_id, m.status, m.start_time, m.end_time, m.drone_id, m.site_id, m.user_id, m.template_id, m.created_at,
              json_build_object('drone_id', d.drone_id, 'model', d.model, 'serial_no', d.serial_no) AS drones,
              json_build_object('site_id', s.site_id, 'site_name', s.site_name) AS sites,
              json_build_object('user_id', u.user_id, 'name', u.name) AS users,
              json_build_object('template_id', t.template_id, 'pattern_type', t.pattern_type) AS mission_templates
       FROM missions m
       LEFT JOIN drones d ON d.drone_id = m.drone_id
       LEFT JOIN sites s ON s.site_id = m.site_id
       LEFT JOIN users u ON u.user_id = m.user_id
       LEFT JOIN mission_templates t ON t.template_id = m.template_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.get('/api/missions/options', async (_req, res) => {
  try {
    const { rows } = await query(`
      SELECT m.mission_id, m.status,
             json_build_object('site_name', s.site_name) AS sites,
             json_build_object('model', d.model) AS drones
      FROM missions m
      LEFT JOIN sites s ON s.site_id = m.site_id
      LEFT JOIN drones d ON d.drone_id = m.drone_id
      ORDER BY m.created_at DESC
    `)
    res.json(rows)
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/missions', async (req, res) => {
  try {
    const { status, start_time, end_time, drone_id, site_id, user_id, template_id } = req.body
    const { rows } = await query(
      `INSERT INTO missions (status, start_time, end_time, drone_id, site_id, user_id, template_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING mission_id, status, start_time, end_time, drone_id, site_id, user_id, template_id, created_at`,
      [status, start_time || null, end_time || null, drone_id, site_id, user_id, template_id],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/missions/:id', async (req, res) => {
  try {
    const { status, start_time, end_time, drone_id, site_id, user_id, template_id } = req.body
    const { rows } = await query(
      `UPDATE missions
       SET status = $1, start_time = $2, end_time = $3, drone_id = $4, site_id = $5, user_id = $6, template_id = $7
       WHERE mission_id = $8
       RETURNING mission_id, status, start_time, end_time, drone_id, site_id, user_id, template_id, created_at`,
      [status, start_time || null, end_time || null, drone_id, site_id, user_id, template_id, req.params.id],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Mission not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/missions/:id', async (req, res) => {
  try {
    await query('DELETE FROM missions WHERE mission_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- WAYPOINTS ----------------
app.get('/api/waypoints', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(
      req,
      { wp_seq: 'w.wp_seq', latitude: 'w.latitude', longitude: 'w.longitude', alt_agl: 'w.alt_agl', created_at: 'w.created_at' },
      'wp_seq',
      'ASC',
    )
    const params = []
    let where = ''
    if (req.query.missionId) {
      params.push(req.query.missionId)
      where = `WHERE w.mission_id = $1`
    }
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM waypoints w ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT w.mission_id, w.wp_seq, w.latitude::float8, w.longitude::float8, w.alt_agl::float8, w.created_at,
              json_build_object('mission_id', m.mission_id, 'status', m.status) AS missions
       FROM waypoints w
       LEFT JOIN missions m ON m.mission_id = w.mission_id
       ${where}
       ORDER BY w.mission_id ASC, ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/waypoints', async (req, res) => {
  try {
    const { mission_id, wp_seq, latitude, longitude, alt_agl } = req.body
    const { rows } = await query(
      `INSERT INTO waypoints (mission_id, wp_seq, latitude, longitude, alt_agl)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING mission_id, wp_seq, latitude::float8, longitude::float8, alt_agl::float8, created_at`,
      [mission_id, wp_seq, latitude, longitude, alt_agl],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.put('/api/waypoints/:missionId/:wpSeq', async (req, res) => {
  try {
    const { latitude, longitude, alt_agl } = req.body
    const { rows } = await query(
      `UPDATE waypoints SET latitude = $1, longitude = $2, alt_agl = $3
       WHERE mission_id = $4 AND wp_seq = $5
       RETURNING mission_id, wp_seq, latitude::float8, longitude::float8, alt_agl::float8, created_at`,
      [latitude, longitude, alt_agl, req.params.missionId, Number(req.params.wpSeq)],
    )
    if (!rows[0]) return res.status(404).json({ error: 'Waypoint not found' })
    res.json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/waypoints/:missionId/:wpSeq', async (req, res) => {
  try {
    await query('DELETE FROM waypoints WHERE mission_id = $1 AND wp_seq = $2', [
      req.params.missionId,
      Number(req.params.wpSeq),
    ])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- TELEMETRY LOGS ----------------
app.get('/api/telemetry', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(req, { ts: 't.ts', battery_pct: 't.battery_pct' }, 'ts')
    const params = []
    let where = ''
    if (req.query.missionId) {
      params.push(req.query.missionId)
      where = `WHERE t.mission_id = $1`
    }
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM telemetry_logs t ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT t.log_id, t.mission_id, t.ts, t.battery_pct::float8,
              json_build_object('mission_id', m.mission_id, 'status', m.status) AS missions
       FROM telemetry_logs t
       LEFT JOIN missions m ON m.mission_id = t.mission_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/telemetry', async (req, res) => {
  try {
    const { mission_id, ts, battery_pct } = req.body
    const { rows } = await query(
      `INSERT INTO telemetry_logs (mission_id, ts, battery_pct)
       VALUES ($1, $2, $3)
       RETURNING log_id, mission_id, ts, battery_pct::float8`,
      [mission_id, ts, battery_pct],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/telemetry/:id', async (req, res) => {
  try {
    await query('DELETE FROM telemetry_logs WHERE log_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

// ---------------- SAFETY EVENTS ----------------
app.get('/api/safety-events', async (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req)
    const orderBy = resolveSort(
      req,
      { time_stamp: 's.time_stamp', event_type: 's.event_type', severity: 's.severity' },
      'time_stamp',
    )
    const conditions = []
    const params = []
    if (req.query.missionId) {
      params.push(req.query.missionId)
      conditions.push(`s.mission_id = $${params.length}`)
    }
    if (req.query.severity) {
      params.push(req.query.severity)
      conditions.push(`s.severity = $${params.length}`)
    }
    if (req.query.eventType?.trim()) {
      params.push(`%${req.query.eventType.trim()}%`)
      conditions.push(`s.event_type ILIKE $${params.length}`)
    }
    if (req.query.search?.trim()) {
      params.push(`%${req.query.search.trim()}%`)
      conditions.push(`s.details ILIKE $${params.length}`)
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const countRes = await query(`SELECT COUNT(*)::int AS count FROM safety_events s ${where}`, params)
    params.push(pageSize, offset)
    const dataRes = await query(
      `SELECT s.event_id, s.mission_id, s.time_stamp, s.event_type, s.severity, s.details,
              json_build_object('mission_id', m.mission_id, 'status', m.status) AS missions
       FROM safety_events s
       LEFT JOIN missions m ON m.mission_id = s.mission_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    )
    res.json(buildPaginated(dataRes.rows, countRes.rows[0].count, page, pageSize))
  } catch (err) {
    sendError(res, err)
  }
})

app.post('/api/safety-events', async (req, res) => {
  try {
    const { mission_id, time_stamp, event_type, severity, details } = req.body
    const { rows } = await query(
      `INSERT INTO safety_events (mission_id, time_stamp, event_type, severity, details)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING event_id, mission_id, time_stamp, event_type, severity, details`,
      [mission_id, time_stamp, event_type, severity, details],
    )
    res.status(201).json(rows[0])
  } catch (err) {
    sendError(res, err)
  }
})

app.delete('/api/safety-events/:id', async (req, res) => {
  try {
    await query('DELETE FROM safety_events WHERE event_id = $1', [req.params.id])
    res.status(204).end()
  } catch (err) {
    sendError(res, err)
  }
})

app.listen(port, () => {
  console.log(`AeroDBMS API listening on http://localhost:${port}`)
})

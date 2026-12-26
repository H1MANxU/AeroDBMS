export type UserRole = 'admin' | 'operator' | 'pilot' | 'technician' | 'viewer'
export type DroneStatus = 'available' | 'in_flight' | 'maintenance' | 'retired'
export type MaintType =
  | 'routine'
  | 'repair'
  | 'calibration'
  | 'battery_service'
  | 'firmware_update'
  | 'inspection'
export type PatternType = 'grid' | 'crosshatch' | 'corridor' | 'orbit' | 'perimeter' | 'manual'
export type MissionStatus = 'planned' | 'active' | 'completed' | 'aborted' | 'cancelled'
export type SafetySeverity = 'low' | 'medium' | 'high' | 'critical'

export interface PaginationParams {
  page: number
  pageSize: number
  search?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PaginatedResult<T> {
  data: T[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface Organisation {
  org_id: string
  org_name: string
  contact_email: string
  created_at: string
}

export interface User {
  user_id: string
  name: string
  role: UserRole
  org_id: string
  created_at: string
  organisations?: Pick<Organisation, 'org_id' | 'org_name'> | null
}

export interface Drone {
  drone_id: string
  model: string
  serial_no: string
  status: DroneStatus
  org_id: string
  created_at: string
  organisations?: Pick<Organisation, 'org_id' | 'org_name'> | null
}

export interface MaintenanceLog {
  maint_id: string
  maint_type: MaintType
  description: string
  timestamp: string
  drone_id: string
  user_id: string | null
  created_at: string
  drones?: Pick<Drone, 'drone_id' | 'model' | 'serial_no'> | null
  users?: Pick<User, 'user_id' | 'name'> | null
}

export interface Site {
  site_id: string
  site_name: string
  user_id: string
  created_at: string
  users?: Pick<User, 'user_id' | 'name'> | null
}

export interface MissionTemplate {
  template_id: string
  pattern_type: PatternType
  default_speed_mps: number
  default_overlap_pct: number
  camera_oblique_deg: number
  user_id: string
  created_at: string
  users?: Pick<User, 'user_id' | 'name'> | null
}

export interface Mission {
  mission_id: string
  status: MissionStatus
  start_time: string | null
  end_time: string | null
  drone_id: string
  site_id: string
  user_id: string
  template_id: string
  created_at: string
  drones?: Pick<Drone, 'drone_id' | 'model' | 'serial_no'> | null
  sites?: Pick<Site, 'site_id' | 'site_name'> | null
  users?: Pick<User, 'user_id' | 'name'> | null
  mission_templates?: Pick<MissionTemplate, 'template_id' | 'pattern_type'> | null
}

export interface Waypoint {
  mission_id: string
  wp_seq: number
  latitude: number
  longitude: number
  alt_agl: number
  created_at: string
  missions?: Pick<Mission, 'mission_id' | 'status'> | null
}

export interface TelemetryLog {
  log_id: string
  mission_id: string
  ts: string
  battery_pct: number
  missions?: Pick<Mission, 'mission_id' | 'status'> | null
}

export interface SafetyEvent {
  event_id: string
  mission_id: string
  time_stamp: string
  event_type: string
  severity: SafetySeverity
  details: string
  missions?: Pick<Mission, 'mission_id' | 'status'> | null
}

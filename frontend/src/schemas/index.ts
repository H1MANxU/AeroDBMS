import { z } from 'zod'

export const organisationSchema = z.object({
  org_name: z.string().trim().min(2, 'Organisation name must be at least 2 characters').max(120),
  contact_email: z.string().trim().email('Enter a valid contact email address'),
})

export const userSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  role: z.enum(['admin', 'operator', 'pilot', 'technician', 'viewer']),
  org_id: z.string().uuid('Select an organisation'),
})

export const droneSchema = z.object({
  model: z.string().trim().min(2, 'Drone model is required').max(100),
  serial_no: z
    .string()
    .trim()
    .min(3, 'Serial number must be at least 3 characters')
    .max(60)
    .regex(/^[A-Za-z0-9\-_]+$/, 'Serial number may only contain letters, numbers, hyphens, and underscores'),
  status: z.enum(['available', 'in_flight', 'maintenance', 'retired']),
  org_id: z.string().uuid('Select an organisation'),
})

export const maintenanceSchema = z.object({
  maint_type: z.enum([
    'routine',
    'repair',
    'calibration',
    'battery_service',
    'firmware_update',
    'inspection',
  ]),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(500),
  timestamp: z.string().min(1, 'Timestamp is required'),
  drone_id: z.string().uuid('Select a drone'),
  user_id: z.string().uuid('Select a technician').nullable().or(z.literal('')),
})

export const siteSchema = z.object({
  site_name: z.string().trim().min(2, 'Site name must be at least 2 characters').max(120),
  user_id: z.string().uuid('Select an assigned user'),
})

export const missionTemplateSchema = z.object({
  pattern_type: z.enum(['grid', 'crosshatch', 'corridor', 'orbit', 'perimeter', 'manual']),
  default_speed_mps: z.coerce.number().gt(0, 'Speed must be > 0').lte(50, 'Max speed is 50 m/s'),
  default_overlap_pct: z.coerce.number().min(0, 'Min 0%').max(95, 'Max 95%'),
  camera_oblique_deg: z.coerce.number().min(-90, 'Min -90°').max(90, 'Max 90°'),
  user_id: z.string().uuid('Select a creator'),
})

export const missionSchema = z
  .object({
    status: z.enum(['planned', 'active', 'completed', 'aborted', 'cancelled']),
    start_time: z.string().nullable().optional(),
    end_time: z.string().nullable().optional(),
    drone_id: z.string().uuid('Select a drone'),
    site_id: z.string().uuid('Select a site'),
    user_id: z.string().uuid('Select an operator/pilot'),
    template_id: z.string().uuid('Select a mission template'),
  })
  .refine(
    (data) => {
      if (data.start_time && data.end_time) {
        return new Date(data.end_time) >= new Date(data.start_time)
      }
      return true
    },
    { message: 'End time must be after start time', path: ['end_time'] },
  )

export const waypointSchema = z.object({
  mission_id: z.string().uuid('Select a mission'),
  wp_seq: z.coerce.number().int('Sequence must be an integer').min(1, 'Sequence must be >= 1'),
  latitude: z.coerce.number().min(-90, 'Latitude min -90').max(90, 'Latitude max 90'),
  longitude: z.coerce.number().min(-180, 'Longitude min -180').max(180, 'Longitude max 180'),
  alt_agl: z.coerce.number().min(0, 'Altitude min 0m').max(5000, 'Altitude max 5000m'),
})

export const telemetrySchema = z.object({
  mission_id: z.string().uuid('Select a mission'),
  ts: z.string().min(1, 'Timestamp is required'),
  battery_pct: z.coerce.number().min(0, 'Min 0%').max(100, 'Max 100%'),
})

export const safetyEventSchema = z.object({
  mission_id: z.string().uuid('Select a mission'),
  time_stamp: z.string().min(1, 'Timestamp is required'),
  event_type: z.string().trim().min(2, 'Event type is required').max(60),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  details: z.string().trim().min(5, 'Details must be at least 5 characters').max(500),
})

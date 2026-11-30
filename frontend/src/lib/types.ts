export type Role = 'citizen' | 'admin';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  phone?: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface LocationInfo {
  id: string;
  latitude: number;
  longitude: number;
  address?: string | null;
  city: string;
  district?: string | null;
  landmark?: string | null;
}

export interface Analysis {
  id: string;
  analysis_type: 'image' | 'nlp' | 'duplicate';
  model_name: string;
  model_mode: 'real' | 'demo' | 'statistical';
  predicted_category?: string | null;
  confidence?: number | null;
  keywords?: string[] | null;
  summary?: string | null;
  urgency_score?: number | null;
  is_corrected: boolean;
  created_at: string;
}

export interface ReportSummary {
  id: string;
  reference: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  latitude: number;
  longitude: number;
  district?: string | null;
  is_demo_data: boolean;
  created_at: string;
}

export interface ReportOut extends ReportSummary {
  description: string;
  citizen_id: string;
  citizen_name?: string | null;
  location: LocationInfo;
  occurred_at: string;
  updated_at: string;
  resolved_at?: string | null;
  resolution_notes?: string | null;
  images: Array<{
    id: string;
    original_filename: string;
    content_type: string;
    size_bytes: number;
    width?: number | null;
    height?: number | null;
    url?: string | null;
  }>;
  analyses: Analysis[];
  status_history: Array<{
    id: string;
    from_status?: string | null;
    to_status: string;
    note?: string | null;
    created_at: string;
  }>;
}

export interface PaginatedReports {
  items: ReportSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface CountPoint {
  key: string;
  label: string;
  count: number;
}

export interface TimePoint {
  period: string;
  count: number;
  predicted: boolean;
  confidence?: number | null;
}

export interface AnalyticsResponse {
  summary: {
    total_reports: number;
    submitted: number;
    under_review: number;
    verified: number;
    in_progress: number;
    resolved: number;
    rejected: number;
    demo_data_count: number;
    real_data_count: number;
    avg_resolution_hours: number | null;
    duplicate_groups: number;
  };
  by_category: CountPoint[];
  by_status: CountPoint[];
  by_district: CountPoint[];
  monthly: TimePoint[];
  forecasts: TimePoint[];
  hotspots: Array<{
    latitude: number;
    longitude: number;
    count: number;
    categories: Record<string, number>;
    district?: string | null;
  }>;
  duplicate_groups: Array<{
    score: number;
    reason: string;
    count: number;
    district?: string | null;
    categories: Record<string, number>;
    references: string[];
    report_ids: string[];
    latitude?: number | null;
    longitude?: number | null;
    is_demo_based?: boolean;
  }>;
  predictions: Array<{
    scope: string;
    key: string;
    predicted_count: number;
    confidence?: number | null;
    model_name: string;
    training_samples: number;
    generated_at: string;
    notes?: string | null;
  }>;
  caveats: string[];
  generated_at: string;
}

export interface MapMarker {
  id: string;
  reference: string;
  title: string;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
  district?: string | null;
  is_demo_data: boolean;
  created_at: string;
}

export interface MapResponse {
  markers: MapMarker[];
  clusters: Array<{
    latitude: number;
    longitude: number;
    count: number;
    categories: Record<string, number>;
    report_ids: string[];
  }>;
  total: number;
  demo_data_present: boolean;
}

export interface MapConfig {
  categories: Array<{ key: string; label: string; color: string }>;
  statuses: Array<{ key: string; label: string }>;
  tile_url: string;
  attribution: string;
  default_center: [number, number];
  default_zoom: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  report_id?: string | null;
  created_at: string;
}

export interface AdminAction {
  id: string;
  admin_id: string;
  admin_name?: string | null;
  report_id?: string | null;
  action: string;
  details?: Record<string, unknown> | null;
  created_at: string;
}

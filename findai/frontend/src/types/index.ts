export interface MissingPerson {
  id: string;
  case_id: string;
  name: string;
  age: number | null;
  gender: string | null;
  guardian_name: string | null;
  city: string | null;
  last_seen_location: string | null;
  latitude: number | null;
  longitude: number | null;
  last_seen_time: string | null;
  description: string | null;
  photo_url: string | null;
  status: string;
  has_embedding: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface FoundPerson {
  id: string;
  age_estimate: number | null;
  gender: string | null;
  found_location: string | null;
  latitude: number | null;
  longitude: number | null;
  found_time: string | null;
  description: string | null;
  photo_url: string | null;
  status: string;
  has_embedding: boolean;
  created_at: string | null;
  matches?: Match[];
}

export interface Camera {
  id: string;
  camera_name: string;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  source_type: string;
  video_source: string | null;
  created_at: string | null;
  is_processing?: boolean;
}

export interface Match {
  id: string;
  missing_person_id: string;
  found_person_id: string | null;
  camera_id: string | null;
  face_similarity: number | null;
  age_score: number | null;
  gender_score: number | null;
  location_score: number | null;
  overall_match_score: number | null;
  status: string;
  created_at: string | null;
  missing_person?: MissingPerson;
  found_person?: FoundPerson;
  camera?: Camera;
  verification_logs?: VerificationLog[];
}

export interface CameraAlert {
  id: string;
  camera_id: string;
  missing_person_id: string;
  snapshot_url: string | null;
  similarity_score: number | null;
  latitude: number | null;
  longitude: number | null;
  detected_at: string | null;
  status: string;
  camera?: Camera;
  missing_person?: MissingPerson;
}

export interface VerificationLog {
  id: string;
  action: string;
  verified_by: string | null;
  notes: string | null;
  timestamp: string | null;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string | null;
  reference_id: string | null;
  read: boolean;
  created_at: string | null;
}

export interface DashboardStats {
  total_missing: number;
  total_found: number;
  potential_matches: number;
  verified_matches: number;
  active_cameras: number;
  active_alerts: number;
  resolved_cases: number;
}

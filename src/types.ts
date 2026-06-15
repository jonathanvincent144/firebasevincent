export interface FirebaseConfigType {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface IoTState {
  relay1: boolean;
  relay2: boolean;
  relay3: boolean;
  relay4: boolean;
  variasi: number; // 0 = off, 1 = var 1, 2 = var 2
  suhu: number;    // temperature
  kelembapan: number; // humidity
  lastUpdated: string;
}

export interface SpeechLogEntry {
  id: string;
  text: string;
  status: 'understood' | 'ignored';
  action: string;
  timestamp: Date;
}

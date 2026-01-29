
export enum AppState {
  WELCOME = 'WELCOME',
  SETUP = 'SETUP',
  RECORDING = 'RECORDING',
  REVIEW = 'REVIEW',
  ANALYSIS = 'ANALYSIS',
  SUCCESS = 'SUCCESS'
}

export interface FeedbackData {
  summary: string;
  confidenceScore: number;
  clarityScore: number;
  keyPoints: string[];
  suggestions: string[];
}

export interface CandidateInfo {
  name: string;
  role: string;
}

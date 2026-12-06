import { createContext, useContext } from 'react';
import type {
  AdaptionBaseModel,
  AdaptionDatasetPurpose,
  AdaptionDatasetRecord,
  AdaptionExperimentRecord,
  AdaptionIntegrationLog,
  RegisteredModel,
} from '../types/sentinel';

export interface AdaptionContextValue {
  connectionState: 'checking' | 'connected' | 'missing_key' | 'auth_error' | 'offline';
  connectionError: string | null;
  baseModels: AdaptionBaseModel[];
  datasets: AdaptionDatasetRecord[];
  experiments: AdaptionExperimentRecord[];
  modelRegistry: RegisteredModel[];
  integrationLogs: AdaptionIntegrationLog[];
  busy: boolean;
  lastActionMessage: string | null;

  checkConnection: () => Promise<void>;
  refreshDatasets: () => Promise<void>;
  prepareAndUploadDataset: (purpose: AdaptionDatasetPurpose, name: string, rows: { prompt: string; completion: string; category?: string }[]) => Promise<boolean>;
  importDatasetFromUrl: (purpose: AdaptionDatasetPurpose, name: string, url: string, files?: string[]) => Promise<boolean>;
  pollDatasetStatus: (datasetId: string) => Promise<void>;
  fetchDatasetEvaluation: (datasetId: string) => Promise<void>;
  downloadDatasetCsv: (datasetId: string) => Promise<string | null>;
  estimateImprove: (datasetId: string, mapping: Record<string, string>) => Promise<any>;
  runImprove: (datasetId: string, mapping: Record<string, string>) => Promise<boolean>;
  inventDataset: (scenarioKey: string, name: string, rows: number) => Promise<boolean>;
  refreshExperiments: () => Promise<void>;
  launchExperiment: (params: {
    datasetId: string;
    purpose: AdaptionDatasetPurpose;
    model?: string;
    trainingMethod: 'sft' | 'dpo';
    hyperparams?: Record<string, unknown>;
    approved: boolean;
  }) => Promise<boolean>;
  downloadCheckpoint: (runId: string) => Promise<void>;
  registerExperimentModel: (exp: AdaptionExperimentRecord, modelName: string) => void;
  approveRegisteredModel: (modelId: string, decision: 'Approved' | 'Rejected') => { ok: boolean; error?: string };
  runLiveInference: (purpose: AdaptionDatasetPurpose, inputPrompt: string) => Promise<{ ok: boolean; text?: string; modelUsed?: string; error?: string }>;
  refreshLogs: () => Promise<void>;
}

export const AdaptionContext = createContext<AdaptionContextValue | null>(null);

export const useAdaption = () => {
  const ctx = useContext(AdaptionContext);
  if (!ctx) throw new Error('useAdaption must be used within AdaptionProvider');
  return ctx;
};

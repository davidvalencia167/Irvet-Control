export type ParameterDisplayType = "numeric" | "text" | "title";
export type ParameterStatus = "active" | "inactive";
export type ParameterSex = "any" | "male" | "female";
export type ParameterAlertType = "low" | "high" | "critical" | "custom";

export interface Species {
  id: string;
  name: string;
  observations: string;
  createdAt: string;
  updatedAt: string;
}

export type SpeciesWritePayload = Pick<Species, "name" | "observations">;

export interface ParameterSpecies {
  id: string;
  parameterId: string;
  speciesId: string;
  name: string;
  observations: string;
  referenceText?: string;
  alertText?: string;
}

export interface ParameterReference {
  id: string;
  parameterId: string;
  speciesId: string;
  ageMin: number | null;
  ageMax: number | null;
  ageUnit: string;
  sex: ParameterSex;
  valueMin: number | null;
  valueMax: number | null;
  unit: string;
  observations: string;
}

export interface ParameterAlert {
  id: string;
  parameterId: string;
  valueMin: number | null;
  valueMax: number | null;
  type: ParameterAlertType;
  description: string;
  observations: string;
}

export interface ParameterTechnicalData {
  parameterId: string;
  exam: string;
  equipment: string;
  processingMethod: string;
  sampleType: string;
  observations: string;
}

export interface Parameter {
  id: string;
  name: string;
  unit: string;
  showAsTitle: boolean;
  displayType: ParameterDisplayType;
  species: ParameterSpecies[];
  references: ParameterReference[];
  alerts: ParameterAlert[];
  technicalData: ParameterTechnicalData;
  status: ParameterStatus;
  createdAt: string;
  updatedAt: string;
}

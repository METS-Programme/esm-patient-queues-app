import { Type } from '@openmrs/esm-framework';

export const configSchema = {
  triageRoomTag: {
    _type: Type.String,
    _description: 'This is triage room tag',
    _default: '3e525526-cd66-46ad-96b3-224d46e75676',
  },
  clinicalRoomTag: {
    _type: Type.String,
    _description: 'This is clinical room tag',
    _default: '96be1b53-e65c-494b-be41-b36899cb5d09',
  },
  queueRoomTag: {
    _type: Type.String,
    _description:
      'Location tag identifying queue rooms. Set to the tag UUID in config.json; the default matches tags named "Queue Room"',
    _default: 'Queue Room',
  },
  receptionDashboardPrivilege: {
    _type: Type.String,
    _description: 'Privilege required to view the reception room page',
    _default: 'App: patientQueue.reception.dashboard',
  },
  triageDashboardPrivilege: {
    _type: Type.String,
    _description: 'Privilege required to view the triage room page',
    _default: 'App: patientQueue.triage.dashboard',
  },
  clinicianDashboardPrivilege: {
    _type: Type.String,
    _description: 'Privilege required to view the clinical room page',
    _default: 'App: patientQueue.clinician.dashboard',
  },
  showExtraVisitAttributesSlot: {
    _type: Type.Boolean,
    _description:
      'Whether on start visit form should handle submission of the extra visit attributes from the extra visit attributes slot',
    _default: false,
  },
  servicePointNames: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _description:
      'Service point display names shown in the reception metrics tiles. Matched against the display names of the location tags configured in the patientqueueing.locationTagPatientQueueCategory global property.',
    _default: ['Triage', 'Clinical Room', 'Laboratory', 'Radiology', 'Main Pharmacy'],
  },
};

export interface PatientQueueConfig {
  triageRoomTag: string;
  clinicalRoomTag: string;
  queueRoomTag: string;
  receptionDashboardPrivilege: string;
  triageDashboardPrivilege: string;
  clinicianDashboardPrivilege: string;
  showExtraVisitAttributesSlot?: boolean;
  servicePointNames?: Array<string>;
}

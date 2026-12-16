import dayjs from 'dayjs';
import useSWR from 'swr';
import {
  type Workspace2DefinitionProps,
  launchWorkspace2,
  openmrsFetch,
  restBaseUrl,
  usePagination,
} from '@openmrs/esm-framework';
import { type PatientQueue } from '../types/patient-queues';
import { getSessionLocationApiUrl } from '../hooks/useQueueRooms';
import { type NewVisitPayload, type ProviderResponse } from '../types';
import { type ResourceFilterCriteria, ResourceRepresentation, toQueryParams } from '../utils/resource-filter-criteria';
import { type PageableResult } from '../utils/pageable-result';
import { extractErrorMessagesFromResponse, handleMutate, QueueStatus } from '../utils/utils';
import { useEffect, useState } from 'react';
import last from 'lodash-es/last';
export const patientQueueStartVisitFormWorkspace = 'patient-queues-start-visit-form-workspace';

export interface PatientQueueFilter extends ResourceFilterCriteria {
  status?: string;
  parentLocation?: string;
  room?: string;
}

export interface NewQueuePayload {
  patient: string;
  provider: string;
  locationFrom: string;
  locationTo: string;
  status: string;
  priority: number;
  priorityComment: string;
  comment: string;
  queueRoom: string;
}

export interface NewCheckInPayload {
  patient: string;
  provider: string;
  currentLocation: string;
  locationTo: string;
  patientStatus: string;
  priority: number;
  priorityComment: string;
  visitComment: string;
  queueRoom: string;
  visitType: string;
  attributes?: Array<{
    attributeType: string;
    value: string;
  }>;
}

export interface LocationResponse {
  uuid: string;
  display: string;
  name: string;
  description: any;
  address1: any;
  address2: any;
  cityVillage: any;
  stateProvince: any;
  country: any;
  postalCode: any;
  latitude: any;
  longitude: any;
  countyDistrict: any;
  address3: any;
  address4: any;
  address5: any;
  address6: any;
  tags: Tag[];
  parentLocation: ParentLocation;
  childLocations: ChildLocation[];
  retired: boolean;
  attributes: any[];
  address7: any;
  address8: any;
  address9: any;
  address10: any;
  address11: any;
  address12: any;
  address13: any;
  address14: any;
  address15: any;
  links: Link[];
  resourceVersion: string;
}

export interface Tag {
  uuid: string;
  display: string;
  links: Link[];
}

export interface Link {
  rel: string;
  uri: string;
  resourceAlias: string;
}

export interface ParentLocation {
  uuid: string;
  display: string;
  links: Link[];
}

export interface ChildLocation {
  uuid: string;
  display: string;
  links: Link[];
}

// get parentlocation
export function useParentLocation(currentQueueLocationUuid: string) {
  // same URL (SWR key) as useQueueRoomLocations, so the page header's fetch
  // warms the cache the check-in form reads from
  const apiUrl = getSessionLocationApiUrl(currentQueueLocationUuid);
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: LocationResponse }, Error>(
    apiUrl,
    openmrsFetch,
    { revalidateOnFocus: false, dedupingInterval: 60_000 },
  );

  return {
    location: data?.data,
    isLoading,
    isError: error,
    isValidating,
    mutate,
  };
}

export function useChildLocations(parentUuid: string) {
  const apiUrl = `${restBaseUrl}/location/${parentUuid}`;
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: LocationResponse }, Error>(
    apiUrl,
    openmrsFetch,
  );

  return {
    location: data?.data,
    isLoading,
    isError: error,
    isValidating,
    mutate,
  };
}

// Fetch providers of a service point
export function useProviders(selectedNextQueueLocation: string) {
  const apiUrl = `${restBaseUrl}/provider?q=&v=custom:(uuid,display,attributes:(value,attributeType:(display)))`;
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    { data: { results: Array<ProviderResponse> } },
    Error
  >(apiUrl, openmrsFetch, { revalidateOnFocus: false, dedupingInterval: 60_000 });

  // Filter providers based on the selected location
  const providers =
    data?.data?.results?.filter((provider) =>
      provider.attributes.some(
        (attr) =>
          attr.attributeType.display === 'Default Location' &&
          typeof attr.value === 'object' &&
          attr.value.uuid === selectedNextQueueLocation,
      ),
    ) || [];

  return {
    providers,
    error,
    isLoading,
    isError: Boolean(error),
    isValidating,
    mutate,
  };
}

export async function getCurrentPatientQueueByPatientUuid(patientUuid: string, currentLocation: string) {
  const apiUrl = `${restBaseUrl}/incompletequeue?queueRoom=${currentLocation}&patient=${patientUuid}&v=full`;

  const abortController = new AbortController();

  return await openmrsFetch(apiUrl, {
    signal: abortController.signal,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

// create visit
export async function createVisit(payload: NewVisitPayload) {
  const abortController = new AbortController();

  return await openmrsFetch(`${restBaseUrl}/visit`, {
    method: 'POST',
    signal: abortController.signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: payload,
  });
}

// update Visit
export async function updateVisit(uuid: string, payload: NewVisitPayload) {
  const abortController = new AbortController();

  return await openmrsFetch(`${restBaseUrl}/visit/${uuid}`, {
    method: 'POST',
    signal: abortController.signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: payload,
  });
}

// get current visit
export async function getCurrentVisit(patient: string, date: string) {
  const apiUrl = `${restBaseUrl}/visit?patient=${patient}&includeInactive=false&fromStartDate=${date}&v=default&limit=1`;
  const abortController = new AbortController();
  return await openmrsFetch(apiUrl, {
    signal: abortController.signal,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export async function checkCurrentVisit(patientUuid) {
  const date = dayjs().format('YYYY-MM-DD');
  const resp = await getCurrentVisit(patientUuid, date);
  return resp.data?.results !== null && resp.data?.results.length > 0;
}

export function usePatientQueues(filter: PatientQueueFilter) {
  const apiUrl = `${restBaseUrl}/patientqueue${toQueryParams(filter)}&onlyInQueueRooms=true&totalCount=true&v=full`;
  const { data, error, isLoading } = useSWR<
    {
      data: PageableResult<PatientQueue>;
    },
    Error
  >(apiUrl, openmrsFetch, {
    // entries are also moved by the kiosk and provider dashboard; poll so those
    // changes converge without waiting for a local mutation trigger
    refreshInterval: 45000,
  });

  return {
    items: data?.data || <PageableResult<PatientQueue>>{},
    isLoading,
    error,
  };
}

export function usePatientQueuePages(
  currentLocation: string,
  currentStatus: string,
  isToggled?: boolean,
  isClinical?: boolean,
) {
  const pageSizes = [10, 20, 30, 40, 50];
  const [currentPage, setCurrentPage] = useState(1);
  const [currentPageSize, setPageSize] = useState(10);
  const [searchString, setSearchString] = useState<string | null>(null);

  // The In Queue tab also shows ON_HOLD and NO_SHOW entries; 'queued' asks the
  // backend for every non-terminal status instead of PENDING only. Room-scoped
  // (My Location) queries fetch all statuses and rely on client-side filtering.
  const serverStatus = isToggled ? (currentStatus === QueueStatus.Pending ? 'queued' : currentStatus) : '';

  const [patientQueueFilter, setPatientQueueFilter] = useState<PatientQueueFilter>({
    startIndex: currentPage - 1,
    v: ResourceRepresentation.Full,
    limit: currentPageSize,
    q: null,
    totalCount: true,
    parentLocation: isToggled && !isClinical ? currentLocation : '',
    status: serverStatus,
    room: !isToggled ? currentLocation : '',
  });

  const { items, isLoading, error } = usePatientQueues(patientQueueFilter);
  const pagination = usePagination(items.results, currentPageSize);

  useEffect(() => {
    setPatientQueueFilter({
      startIndex: (currentPage - 1) * currentPageSize,
      v: ResourceRepresentation.Full,
      limit: currentPageSize,
      q: searchString,
      totalCount: true,
      parentLocation: isToggled && !isClinical ? currentLocation : '',
      status: serverStatus,
      room: !isToggled ? currentLocation : '',
    });
  }, [searchString, currentPage, currentPageSize, currentLocation, currentStatus, isToggled, isClinical, serverStatus]);

  return {
    items: pagination.results,
    pagination,
    totalCount: items.totalCount,
    currentPageSize,
    currentPage,
    setCurrentPage,
    setPageSize,
    pageSizes,
    isLoading,
    error,
    setSearchString,
  };
}

export const getOriginFromPathName = (pathname = '') => {
  const from = pathname.split('/');
  return last(from);
};

export async function updateQueueEntry(
  status: string,
  providerUuid: string,
  queueUuid: string,
  priority: number,
  priorityComment: string,
  comment: string,
) {
  const abortController = new AbortController();

  return await openmrsFetch(`${restBaseUrl}/patientqueue/${queueUuid}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: abortController.signal,
    body: {
      provider: {
        uuid: providerUuid,
      },
      status: status,
      priority: priority ? priority : 0,
      priorityComment: priorityComment === 'Urgent' ? 'Priority' : priorityComment,
      comment: comment,
    },
  });
}

export async function addQueueEntry(payload: NewQueuePayload) {
  const abortController = new AbortController();

  return await openmrsFetch(`${restBaseUrl}/patientqueue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: abortController.signal,
    body: payload,
  });
}

export async function checkInQueue(payload: NewCheckInPayload) {
  const abortController = new AbortController();

  return await openmrsFetch(`${restBaseUrl}/checkinpatient`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: abortController.signal,
    body: payload,
  });
}

export function generateVisitQueueNumber(location: string, patient: string) {
  const abortController = new AbortController();
  return openmrsFetch(`${restBaseUrl}/queuenumber?patient=${patient}&location=${location}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: abortController.signal,
  });
}

export function getCareProvider(provider: string) {
  const abortController = new AbortController();

  return openmrsFetch(`${restBaseUrl}/provider?user=${provider}&v=full`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: abortController.signal,
  });
}

export function getLocationByUuid(uuid: string) {
  const abortController = new AbortController();
  const url = `${restBaseUrl}/location/${uuid}`;
  return openmrsFetch(url, {
    method: 'GET',
    signal: abortController.signal,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export function getPatientQueueUuid(uuid: string) {
  const abortController = new AbortController();
  const url = `${restBaseUrl}/patientqueue/${uuid}?v=full`;
  return openmrsFetch<PatientQueue>(url, {
    method: 'GET',
    signal: abortController.signal,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export const launchStartVisitForm = () => {
  launchWorkspace2(
    'patient-queues-patient-search-workspace',
    {
      initialQuery: '',
      workspaceTitle: 'Start Visit',
      onPatientSelected(
        patientUuid: string,
        patient: fhir.Patient,
        launchChildWorkspace: Workspace2DefinitionProps['launchChildWorkspace'],
        closeWorkspace: Workspace2DefinitionProps['closeWorkspace'],
      ) {
        launchChildWorkspace(patientQueueStartVisitFormWorkspace, {
          patientUuid: patient.id,
        });
      },
    },
    {
      startVisitWorkspaceName: 'patient-queues-start-visit-form-workspace',
    },
  );
};

/**
 * Lifecycle actions that must go through the provider queue endpoint, because moves
 * into or out of ON_HOLD / NO_SHOW are rejected on the legacy /patientqueue endpoint.
 * RECALL brings a held or no-show entry back as called; REOPEN puts it back to waiting.
 */
export type QueueLifecycleAction = 'HOLD' | 'NO_SHOW' | 'RECALL' | 'REOPEN';

const lifecycleStatusByAction: Record<QueueLifecycleAction, string> = {
  HOLD: 'HOLD',
  NO_SHOW: 'NO_SHOW',
  RECALL: 'CALLED',
  REOPEN: 'WAITING',
};

export async function performQueueLifecycleAction(
  queueUuid: string,
  action: QueueLifecycleAction,
  comment?: string,
): Promise<unknown> {
  const status = lifecycleStatusByAction[action];

  try {
    const response = await openmrsFetch(`${restBaseUrl}/patientqueueing/providerqueuebylocation/${queueUuid}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, comment }),
    });
    handleMutate(`${restBaseUrl}/patientqueue`);
    return response?.data;
  } catch (error) {
    const message =
      extractErrorMessagesFromResponse(error)?.[0] ?? 'Action failed. Please check your privileges and try again.';
    throw new Error(message);
  }
}

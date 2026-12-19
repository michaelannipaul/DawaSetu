export type AuthRole = 'patient' | 'pharmacist';

export interface MockUserAccount {
  id: string;
  role: AuthRole;
  name: string;
  phone: string;
  locality: string;
  /** Linked pharmacy ID when role === 'pharmacist' */
  pharmacyId?: string;
}

export const SHARED_DEMO_PASSWORD = 'dawasetu123';

export const MOCK_PATIENT_USERS: MockUserAccount[] = [
  {
    id: 'pat-1',
    role: 'patient',
    name: 'Soham Chatterjee',
    phone: '9830011111',
    locality: 'Khadina More, Chinsurah',
  },
  {
    id: 'pat-2',
    role: 'patient',
    name: 'Ananya Sen',
    phone: '9830022222',
    locality: 'Bandel Station Road',
  },
  {
    id: 'pat-3',
    role: 'patient',
    name: 'Raju Mondal',
    phone: '9830033333',
    locality: 'Pipulpati, Chinsurah',
  },
  {
    id: 'pat-4',
    role: 'patient',
    name: 'Priya Das',
    phone: '9830044444',
    locality: 'Chandannagar Strand',
  },
  {
    id: 'pat-5',
    role: 'patient',
    name: 'Amitava Roy',
    phone: '9830055555',
    locality: 'Hooghly Ghat',
  },
];

export const MOCK_PHARMACIST_USERS: MockUserAccount[] = [
  {
    id: 'pharma-1',
    role: 'pharmacist',
    name: 'Chinsurah Medical Hall',
    phone: '9830144210',
    locality: 'Khadina More, Chinsurah',
    pharmacyId: 'ph-chinsurah-med',
  },
  {
    id: 'pharma-2',
    role: 'pharmacist',
    name: 'Hooghly Jan Aushadhi & Care',
    phone: '9830211904',
    locality: 'Bandel Station Road',
    pharmacyId: 'ph-hooghly-janaushadhi',
  },
  {
    id: 'pharma-3',
    role: 'pharmacist',
    name: 'Imambara 24×7 Night Pharmacy',
    phone: '9831077889',
    locality: 'Hospital Gate, Chinsurah',
    pharmacyId: 'ph-imambara-24x7',
  },
];

export function authenticateMockUser(
  phoneInput: string,
  passwordInput: string,
  role: AuthRole
): MockUserAccount | null {
  const normalizedPhone = phoneInput.replace(/\D/g, '').slice(-10);
  if (passwordInput !== SHARED_DEMO_PASSWORD) return null;

  const list = role === 'patient' ? MOCK_PATIENT_USERS : MOCK_PHARMACIST_USERS;
  return list.find((u) => u.phone === normalizedPhone) ?? null;
}

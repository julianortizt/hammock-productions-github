'use client';

import { useParams } from 'next/navigation';
import { ContractEditor } from '@/components/admin/contract-editor';

export default function EditContractPage() {
  const params = useParams<{ id: string }>();
  const raw = params?.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  return <ContractEditor contractId={id} />;
}

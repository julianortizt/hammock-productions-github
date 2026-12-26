import { ContractEditor } from '@/components/admin/contract-editor';

export default async function NewContractPage({
  searchParams,
}: {
  searchParams: Promise<{ templateId?: string }>;
}) {
  const params = await searchParams;
  return <ContractEditor initialTemplateId={params.templateId} />;
}

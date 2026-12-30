import { Draftspace } from "../../../components/Draftspace";

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return <Draftspace documentId={(await params).id} />;
}

import DocumentCreator from "@/components/DocumentCreator";
import { loadDocuments } from "@/lib/templates";

export default function Page() {
  return <DocumentCreator documents={loadDocuments()} />;
}

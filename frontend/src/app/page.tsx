import App from "@/components/App";
import { loadDocuments } from "@/lib/templates";

export default function Page() {
  return <App documents={loadDocuments()} />;
}

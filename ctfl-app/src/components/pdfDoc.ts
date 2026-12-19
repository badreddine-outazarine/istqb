import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { pdfUrl } from "../util";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const docs = new Map<string, Promise<pdfjs.PDFDocumentProxy>>();
export const getDoc = (file?: string) => {
  const url = pdfUrl(file);
  if (!docs.has(url)) docs.set(url, pdfjs.getDocument(url).promise);
  return docs.get(url)!;
};
export { pdfjs };

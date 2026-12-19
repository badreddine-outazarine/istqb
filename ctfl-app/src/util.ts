export const SYLLABUS_FILE = "ISTQB_CTFL_Syllabus_v4.0.1.pdf";
export const GLOSSARY_FILE = "istqbGlossary.pdf";
export const pdfUrl = (file: string = SYLLABUS_FILE) => `${import.meta.env.BASE_URL}pdfs/${file}`;
export const pdfHref = (page: number, file: string = SYLLABUS_FILE) => `${pdfUrl(file)}#page=${page}`;
export const chVar = (n: number) => (n ? `var(--c${n})` : "var(--cr)");

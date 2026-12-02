import { CodeBlock as StratumCodeBlock } from "@yakihyuk0728/stratum-ui";
import { tr } from "./i18n";

// The explorer's code panels are the library's own CodeBlock (highlighting, corner copy button, focusable scroll region):
// the site dogfoods it instead of keeping a highlighter of its own. Token colours are set for the site in site.css.

export interface CodeBlockProps {
  code: string;
  /** The highlighter's language ("tsx", "css", "sh"). */
  language?: string;
  /** Accessible name of the scrollable code region. */
  label?: string;
  /** A filename or caption in a bar above the code (with the language beside it); without it the copy button sits in
   * the corner and no bar takes up room. */
  title?: string;
  className?: string;
}

/** Code with a copy button; long code scrolls inside the block. */
export function CodeBlock({ code, language = "tsx", label = tr("코드", "Code"), title, className }: CodeBlockProps) {
  return (
    <StratumCodeBlock
      code={code}
      language={language}
      title={title}
      showLanguage={!!title}
      label={label}
      maxHeight={480}
      className={`site-code ${className ?? ""}`}
    />
  );
}

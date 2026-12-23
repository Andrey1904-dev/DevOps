import Markdown from "react-markdown";
import windows from "../../../docs/LOCAL_SETUP_WINDOWS.md?raw";
import mac from "../../../docs/LOCAL_SETUP_MACOS.md?raw";

// The guide travels with this exact build, even before a public release.
export default function LabSetup() {
  return (
    <section
      aria-label="Подготовка лабораторий"
      style={{ overflowWrap: "anywhere" }}
    >
      <p>Открой инструкцию для своего компьютера</p>
      {(
        [
          ["windows", "Windows 11 и WSL2 Ubuntu", windows],
          ["mac", "macOS", mac],
        ] as const
      ).map(([id, title, guide]) => (
        <details key={id} id={"setup-" + id}>
          <summary>{title}</summary>
          <Markdown
            skipHtml
            components={{
              h1: ({ children }) => <h2>{children}</h2>,
              h2: ({ children }) => <h3>{children}</h3>,
              a: ({ href, children }) =>
                href?.startsWith("https://") ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ) : (
                  <span>{children}</span>
                ),
              img: () => null,
            }}
          >
            {guide}
          </Markdown>
        </details>
      ))}
    </section>
  );
}

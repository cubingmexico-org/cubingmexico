import {
  SiDiscord,
  SiFacebook,
  SiGithub,
  SiInstagram,
} from "@icons-pack/react-simple-icons";
import { ThemeToggle } from "@workspace/shared/components/theme-toggle";
import { WEB_APP_URL } from "@/lib/site";

const socials = [
  { href: "https://facebook.com/cubingmexico", Icon: SiFacebook },
  { href: "https://instagram.com/cubingmexico", Icon: SiInstagram },
  { href: "https://discord.gg/N9KcpWngz7", Icon: SiDiscord },
];

export function Footer() {
  return (
    <footer className="mt-auto bg-chrome text-white/70">
      <div className="h-1 bg-brand" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <a
              className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white uppercase"
              href="https://github.com/cubingmexico-org"
            >
              <SiGithub className="size-5" />
              Cubing México
            </a>
            <p className="mt-2 text-sm text-white/70">
              Resultados en vivo de competencias WCA en México.{" "}
              <a href={WEB_APP_URL} className="underline hover:text-white">
                Ir al sitio principal
              </a>
            </p>
          </div>
          <div className="flex items-center gap-4">
            {socials.map(({ href, Icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/70 transition-colors hover:text-white"
              >
                <Icon className="size-5" />
              </a>
            ))}
          </div>
        </div>
        <div className="mt-6 flex justify-center sm:justify-end">
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

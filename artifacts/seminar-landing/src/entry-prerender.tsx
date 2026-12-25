import type { ComponentType } from "react";
import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router as WouterRouter } from "wouter";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LangProvider } from "./lib/i18n";
import Academy from "./pages/Academy";
import AiEmployeePack from "./pages/AiEmployeePack";
import AiLiteracyInstructor from "./pages/AiLiteracyInstructor";
import AiStarter from "./pages/AiStarter";
import AiTeam from "./pages/AiTeam";
import AiVideoCourse from "./pages/AiVideoCourse";
import Home from "./pages/Home";
import PhysicalClasses from "./pages/PhysicalClasses";
import Services from "./pages/Services";

/**
 * Used only while building (see prerenderRouteMetaPlugin in vite.config.ts): renders the public
 * pages below to text, so AI search and other crawlers that do not run JavaScript can read them.
 * The words come from the page components themselves, so they cannot drift from what visitors see.
 * Anything live (prices and seats from the API, session dates, countdowns, sign-up counts) is not
 * in here on purpose: it would stay frozen at the last publish. Such parts are wrapped in
 * `!import.meta.env.SSR` in their components, which is always true in the browser.
 */
export const PRERENDERED_PAGES: Record<string, ComponentType> = {
  "/": Academy,
  "/course/vibecoding": Home,
  "/course/ai-starter": AiStarter,
  "/course/ai-video": AiVideoCourse,
  "/course/ai-literacy-instructor": AiLiteracyInstructor,
  "/physical-classes": PhysicalClasses,
  "/ai-employee-pack": AiEmployeePack,
  "/services": Services,
  "/ai-team": AiTeam,
};

export function renderPage(path: string): Promise<string> {
  const Page = PRERENDERED_PAGES[path];
  if (!Page) return Promise.reject(new Error(`No prerendered page for ${path}`));
  return new Promise((resolve, reject) => {
    let html = "";
    const sink = new Writable({
      write(chunk, _encoding, done) { html += chunk.toString(); done(); },
      final(done) { resolve(html); done(); },
    });
    const stream = renderToPipeableStream(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
        <TooltipProvider>
          <LangProvider>
            <WouterRouter ssrPath={path}><Page /></WouterRouter>
          </LangProvider>
        </TooltipProvider>
      </QueryClientProvider>,
      { onAllReady: () => stream.pipe(sink), onShellError: reject, onError: reject },
    );
  });
}

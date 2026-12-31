import { render } from "@solidjs/web";
import { Errored, createSignal, createMemo, untrack } from "solid-js";
import { createRouter, defineRoutes } from "@solidjs/router";

// 1. Reactive Registries
const [routes, setRoutes] = createSignal<any[]>([]);
const [registry, setRegistry] = createSignal<Record<string, any>>({});

// 2. The Global API (Exposed to Community)
(window as any).App = (window as any).App || {};
(window as any).App.register = (name: string, component: any) => {
  setRegistry(prev => ({ ...prev, [name]: component }));
  console.log(`[Core] Registered component: ${name}`);
};
(window as any).App.get = (name: string) => registry()[name];
(window as any).App.listRegistered = () => Object.keys(registry());
(window as any).App.html = (strings: TemplateStringsArray, ...values: any[]) => {
  let markup = strings[0];
  for (let i = 0; i < values.length; i++) {
    markup += String(values[i] ?? "") + strings[i + 1];
  }
  const template = document.createElement("template");
  template.innerHTML = markup.trim();
  return template.content.cloneNode(true);
};

// 3. The Dynamic Page Loader
const DynamicPage = (props: { componentName: string }): any => {
  return createMemo(() => {
    const Component = registry()[props.componentName];
    return Component ? Component() : createComponent("div", { children: `Component ${props.componentName} not found` });
  });
};

// 4. The Shell Component — dynamic routing using createRouter + defineRoutes
const Shell = () => {
  // Build route definitions from the manifest routes signal
  const routeDefs = defineRoutes(
    untrack(() => routes()).map((r: any) => ({
      path: r.path,
      component: () => <DynamicPage componentName={r.component} />,
    }))
  );
  const Router = createRouter({ routes: routeDefs, base: import.meta.env.BASE_URL });
  return (
    <Errored
      fallback={(error, reset) => (
        <div class="min-h-dvh grid place-items-center p-6 bg-background text-foreground">
          <div class="max-w-lg w-full rounded-[14px] border border-white/[0.08] bg-white/[0.04] p-6">
            <p class="text-sm font-semibold mb-2">Something went wrong loading this view</p>
            <p class="text-xs text-muted-foreground mb-4 break-words">{String(error())}</p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="rounded-[10px] bg-white text-black px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 transition-opacity"
                onClick={() => reset()}
              >
                Try again
              </button>
              <button
                type="button"
                class="rounded-[10px] border border-white/[0.12] px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-white/[0.06] transition-colors"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      )}
    >
      <Router>
        {(rp: any) => {
          const Layout = untrack(() => registry()["Layout"]);
          return Layout ? Layout({ children: rp.children }) : rp.children;
        }}
      </Router>
    </Errored>
  );
};

// 5. Bootstrap function
export async function bootstrap() {
  const loader = await import("./loader.js");
  const manifest = await loader.bootstrap();

  // Map the routes from the manifest
  setRoutes(manifest.routes || []);
  // Solid 2's production build flushes signal writes on a microtask, so let
  // routes settle before the Shell reads them for the first render.
  await Promise.resolve();

  // Render the Shell
  const rootEl = document.getElementById("root");
  if (!rootEl) throw new Error("Root element #root not found");
  render(() => <Shell />, rootEl);

  return manifest;
}

// Expose bootstrap globally for main.tsx
(window as any).App.bootstrap = bootstrap;

// Helper for createComponent (not exported by solid-js directly in this version)
function createComponent(tag: any, props: any): any {
  if (typeof tag === "string") {
    const el = document.createElement(tag);
    if (props && props.children) {
      if (typeof props.children === "string") {
        el.textContent = props.children;
      } else if (Array.isArray(props.children)) {
        props.children.forEach((c: any) => el.appendChild(c));
      } else {
        el.appendChild(props.children);
      }
    }
    return el;
  }
  return tag(props);
}

import type { ReactNode } from 'react';
import { HelmetProvider } from 'react-helmet-async';

/** Providers around the router. Routes live in src/routes.tsx. */
const App = ({ children }: { children: ReactNode }) => <HelmetProvider>{children}</HelmetProvider>;

export default App;

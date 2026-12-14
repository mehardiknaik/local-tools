import { useRoutes } from 'react-router';
import { routes } from '@/routes';
import { HelmetProvider } from 'react-helmet-async';

const App = () => {
  const element = useRoutes(routes);
  return <HelmetProvider>{element}</HelmetProvider>;
};

export default App;

import { renderToString } from 'react-dom/server';
import type { WelcomePage } from '../ui/WebWelcome';
import { Site } from './Site';

export { SITE_META } from './meta';
export const render = (page: WelcomePage) => renderToString(<Site initial={page} />);

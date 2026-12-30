import './base.css';
import { hydrateRoot } from 'react-dom/client';
import { initialWelcome } from '../ui/WebWelcome';
import { Site } from './Site';

const page = initialWelcome();
if (page) hydrateRoot(document.getElementById('root')!, <Site initial={page} />);

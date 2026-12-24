import {createRoot} from 'react-dom/client';
import {album} from './open.js';
import {ReadOnly} from './ReadOnly';
createRoot(document.getElementById('app')!).render(<ReadOnly openAlbum={album}/>);

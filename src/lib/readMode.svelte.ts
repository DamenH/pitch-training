import { PageModes } from './pageModes.svelte';

/** Read: see notation, then name the note or sing the phrase. */
export type ReadMode = 'name' | 'sing';

export const readModes = new PageModes<ReadMode>('read', ['name', 'sing'], { name: 'Name', sing: 'Sing' });

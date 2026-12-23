// The choices in the player creator. Kept apart from the 3D code so the quiz still works if 3D cannot load.
export const SQUAD = [['dreads', 'Rio'], ['fade', 'Kofi'], ['goatee', 'Arjun'], ['curtains', 'Kabir'], ['ponytail', 'Jin'], ['afro', 'Mateo'], ['crop', 'Luca'], ['blond', 'Nils'], ['bob', 'Mei'], ['fringe', 'Clara'], ['bun', 'Sofia']].map(([id, name]) => ({ id, name }));
export const PATTERNS = [['solid', 'Plain'], ['stripes', 'Stripes'], ['hoops', 'Hoops'], ['halves', 'Halves'], ['sash', 'Sash'], ['chevron', 'Chevron'], ['fade', 'Fade']];
export const PARTY = [['roar', 'Roar'], ['fists', 'Fist pumps'], ['leap', 'Leap'], ['point', 'Big arms'], ['groove', 'Groove'], ['bounce', 'Bounce'], ['silly', 'Silly dance']];
export const DEFAULT_LOOK = { face: 'dreads', pattern: 'stripes', c1: '#e8392b', c2: '#14161c', shorts: '#14161c', socks: '#e8392b', trim: '#ffffff', boots: '#f5f7fa', name: 'YOU', num: '7', party: 'roar' };

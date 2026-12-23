// Public visitors and accounts without a staff profile are ordinary users.
export const ROLES = Object.freeze({ USER: 'user', BARISTA: 'barista', ADMIN: 'admin' });
export const normalizeRole = role => Object.values(ROLES).includes(role) ? role : ROLES.USER;
export const isStaff = role => role === ROLES.ADMIN || role === ROLES.BARISTA;
export const isAdmin = role => role === ROLES.ADMIN;
export const isStaffRoute = hash => ['#staff', '#admin', '#barista'].includes(hash);
export const staffTabs = role => isAdmin(role) ? ['orders', 'menu', 'settings', 'users'] : isStaff(role) ? ['orders'] : [];
export const roleDestination = role => role===ROLES.ADMIN?'#admin':role===ROLES.BARISTA?'#barista':'';

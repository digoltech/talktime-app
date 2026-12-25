export const soft = { boxShadow: '0px 6px 20px rgba(21, 18, 31, 0.07)' };
export const ink = 'text-[#15121F] dark:text-white';
export const muted = 'text-[#6B6780] dark:text-gray-400';
export const circle = 'w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-gray-800';
export const rupees = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const colors: Record<string, string> = {
  black: '#1F1F24',
  blue: '#3B6FD8',
  gold: '#D9B56C',
  gray: '#8E8E93',
  green: '#4CAF7A',
  grey: '#8E8E93',
  lilac: '#C3B1E1',
  navy: '#232B45',
  pink: '#F2A2B8',
  purple: '#8E6BD0',
  red: '#D64545',
  silver: '#C9CCD1',
  white: '#F4F4F4',
  yellow: '#F2CF4A',
};
export const dot = (name = '') =>
  colors[Object.keys(colors).find(k => name.toLowerCase().includes(k)) ?? ''] ?? '#B8B5C6';

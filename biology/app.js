import { lab } from '../lab/lab.js?v=7';
import { TEXT, LEN } from './text.js?v=7';

lab({
  base: 'biology', v: 7, title: 'موسوعة الأحياء التفاعلية', lead: 'انظر داخل الجسم، وراقب الحياة وهي تعمل.',
  tint: ['#0a0306', '#451522', '#ffb199'], text: TEXT, len: LEN,
  models: {
    cell: { name: 'الخلية', load: async l => (await import('./cell.js?v=7')).load(l) },
    heart: { name: 'القلب النابض', load: async l => (await import('./heart.js?v=7')).load(l) },
  },
});

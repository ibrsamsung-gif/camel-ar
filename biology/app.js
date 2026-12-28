import { lab } from '../lab/lab.js?v=3';
import { TEXT, LEN } from './text.js?v=3';

lab({
  base: 'biology', v: 3, title: 'موسوعة الأحياء التفاعلية', lead: 'انظر داخل الجسم، وراقب الحياة وهي تعمل.',
  tint: ['#0a0306', '#451522', '#ffb199'], text: TEXT, len: LEN,
  models: {
    heart: { name: 'القلب النابض', load: async l => (await import('./heart.js?v=3')).load(l) },
  },
});

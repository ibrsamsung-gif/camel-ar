import { lab } from '../lab/lab.js?v=14';
import { TEXT, LEN } from './text.js?v=14';

lab({
  base: 'biology', v: 14, title: 'موسوعة الأحياء التفاعلية', lead: 'انظر داخل الجسم، وراقب الحياة وهي تعمل.',
  tint: ['#0a0306', '#451522', '#ffb199'], text: TEXT, len: LEN,
  models: {
    heart: { name: 'القلب النابض', line: 'القلب أمامك بحجمه الحقيقي', load: async l => (await import('./heart.js?v=14')).load(l) },
    cell: { name: 'الخلية', line: 'الخلية أمامك', load: async l => (await import('./cell.js?v=14')).load(l) },
  },
});

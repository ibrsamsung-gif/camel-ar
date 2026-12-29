import { lab } from '../lab/lab.js?v=14';
import { TEXT, LEN } from './text.js?v=14';

lab({
  base: 'chemistry', v: 14, title: 'موسوعة الكيمياء التفاعلية', lead: 'ابنِ المواد بيدك، وادخل بين ذراتها.',
  tint: ['#020807', '#0d3b33', '#8fe0c8'], text: TEXT, len: LEN,
  models: {
    water: { name: 'جزيء الماء', line: 'جزيء الماء أمامك', load: async l => (await import('./water.js?v=14')).load(l) },
    salt: { name: 'بلورة الملح', line: 'بلورة الملح أمامك', load: async l => (await import('./salt.js?v=14')).load(l) },
  },
});

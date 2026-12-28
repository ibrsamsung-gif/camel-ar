import { lab } from '../lab/lab.js?v=9';
import { TEXT, LEN } from './text.js?v=8';

lab({
  base: 'chemistry', v: 8, title: 'موسوعة الكيمياء التفاعلية', lead: 'ابنِ المواد بيدك، وادخل بين ذراتها.',
  tint: ['#020807', '#0d3b33', '#8fe0c8'], text: TEXT, len: LEN,
  models: {
    water: { name: 'جزيء الماء', load: async l => (await import('./water.js?v=8')).load(l) },
    salt: { name: 'بلورة الملح', load: async l => (await import('./salt.js?v=8')).load(l) },
  },
});

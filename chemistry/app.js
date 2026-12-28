import { lab } from '../lab/lab.js?v=6';
import { TEXT, LEN } from './text.js?v=6';

lab({
  base: 'chemistry', v: 6, title: 'موسوعة الكيمياء التفاعلية', lead: 'ابنِ المواد بيدك، وادخل بين ذراتها.',
  tint: ['#020807', '#0d3b33', '#8fe0c8'], text: TEXT, len: LEN,
  models: {
    water: { name: 'جزيء الماء', load: async l => (await import('./water.js?v=6')).load(l) },
    salt: { name: 'بلورة الملح', load: async l => (await import('./salt.js?v=6')).load(l) },
  },
});

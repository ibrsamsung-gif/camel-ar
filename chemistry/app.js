import { lab } from '../lab/lab.js?v=1';
import { TEXT, LEN } from './text.js?v=1';

lab({
  base: 'chemistry', v: 1, title: 'موسوعة الكيمياء التفاعلية', lead: 'ابنِ المواد بيدك، وادخل بين ذراتها.',
  tint: ['#020807', '#0d3b33', '#8fe0c8'], text: TEXT, len: LEN,
  models: {
    water: { name: 'جزيء الماء', load: async l => (await import('./water.js?v=1')).load(l) },
  },
});

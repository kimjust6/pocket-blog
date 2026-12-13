<script>
import { h } from 'vue';
import iconDefs from '../../../pb_public/icons/icons.json';

export default {
    name: 'AppIcon',
    props: {
        name: { type: String, required: true },
        iconClass: { type: String, default: '' },
        svgId: { type: String, default: null },
    },
    setup(props) {
        return () => {
            const def = iconDefs[String(props.name || '').toLowerCase()];
            if (!def) return null;
            return h(
                'svg',
                {
                    id: props.svgId || undefined,
                    xmlns: 'http://www.w3.org/2000/svg',
                    width: def.width || undefined,
                    height: def.height || undefined,
                    viewBox: def.viewBox,
                    fill: def.fill || undefined,
                    stroke: def.stroke || undefined,
                    'stroke-width': def.strokeWidth || undefined,
                    'stroke-linecap': def.strokeLinecap || undefined,
                    'stroke-linejoin': def.strokeLinejoin || undefined,
                    class: props.iconClass || def.defaultClass || undefined,
                    'aria-hidden': 'true',
                },
                def.nodes.map(([tag, attrs]) => h(tag, attrs))
            );
        };
    },
};
</script>

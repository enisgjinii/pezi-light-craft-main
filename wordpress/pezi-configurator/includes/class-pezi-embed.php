<?php
/**
 * Shortcode and product-page iframe embed. Three.js is never enqueued
 * site-wide: the iframe loads the configurator origin on demand.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Embed
{
    public static function init()
    {
        add_shortcode('pezi_lightbox_configurator', array(__CLASS__, 'shortcode'));
        add_action('woocommerce_before_single_product', array(__CLASS__, 'maybe_hide_native'));
        add_action('woocommerce_after_single_product_summary', array(__CLASS__, 'maybe_embed'), 4);
    }

    public static function shortcode($atts)
    {
        $atts = shortcode_atts(
            array(
                'height' => '820',
            ),
            $atts,
            'pezi_lightbox_configurator'
        );
        return self::iframe((int) $atts['height']);
    }

    public static function maybe_embed()
    {
        if (! function_exists('is_product') || ! is_product()) {
            return;
        }
        if (! (int) Pezi_Configurator_Settings::get('embed_on_products', 1)) {
            return;
        }
        if (! self::is_mapped_product()) {
            return;
        }
        echo self::iframe(820); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
    }

    public static function maybe_hide_native()
    {
        if (! (int) Pezi_Configurator_Settings::get('hide_native_cart', 1)) {
            return;
        }
        if (! self::is_mapped_product()) {
            return;
        }
        remove_action('woocommerce_single_product_summary', 'woocommerce_template_single_add_to_cart', 30);
    }

    private static function is_mapped_product()
    {
        if (! function_exists('wc_get_product')) {
            return false;
        }
        $product = wc_get_product(get_the_ID());
        if (! $product) {
            return false;
        }
        $ids = array(
            absint(Pezi_Configurator_Settings::get('product_s25')),
            absint(Pezi_Configurator_Settings::get('product_s35')),
            absint(Pezi_Configurator_Settings::get('product_s120')),
        );
        return in_array((int) $product->get_id(), $ids, true);
    }

    private static function iframe($height)
    {
        $src = untrailingslashit((string) Pezi_Configurator_Settings::get('configurator_url'));
        if ($src === '') {
            return '<p>' . esc_html__('Set the configurator URL in Settings → PEZI Configurator.', 'pezi-configurator') . '</p>';
        }
        $src = add_query_arg('embed', '1', $src);
        $height = max(480, min(1400, (int) $height));
        $id = 'pezi-configurator-frame';
        ob_start();
        ?>
        <div class="pezi-configurator-embed" style="width:100%;max-width:100%;margin:1.5rem 0;">
            <iframe
                id="<?php echo esc_attr($id); ?>"
                title="<?php echo esc_attr__('PEZI lightbox configurator', 'pezi-configurator'); ?>"
                src="<?php echo esc_url($src); ?>"
                loading="lazy"
                referrerpolicy="strict-origin-when-cross-origin"
                style="width:100%;height:<?php echo (int) $height; ?>px;border:0;border-radius:12px;background:#111;"
            ></iframe>
        </div>
        <script>
        (function () {
          window.addEventListener('message', function (event) {
            if (!event || !event.data || event.data.type !== 'pezi-embed-height') return;
            var frame = document.getElementById(<?php echo wp_json_encode($id); ?>);
            if (frame && typeof event.data.height === 'number') {
              frame.style.height = Math.max(480, event.data.height) + 'px';
            }
          });
        })();
        </script>
        <?php
        return ob_get_clean();
    }
}

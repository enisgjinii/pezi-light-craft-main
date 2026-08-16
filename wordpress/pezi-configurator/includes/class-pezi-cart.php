<?php
/**
 * Validate configurations, restore pending carts, display human-readable
 * personalisation, persist it onto the order, and prevent merging.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Cart
{
    const META_PREFIX = 'pezi_';
    const MAX_CHARS   = 500;
    const MAX_PANELS  = 6;

    public static function init()
    {
        add_action('template_redirect', array(__CLASS__, 'restore_from_token'));
        add_filter('woocommerce_add_cart_item_data', array(__CLASS__, 'unique_cart_item'), 10, 3);
        add_filter('woocommerce_add_cart_item_data', array(__CLASS__, 'prevent_merge_key'), 20, 3);
        add_filter('woocommerce_get_item_data', array(__CLASS__, 'cart_item_display'), 10, 2);
        add_action('woocommerce_checkout_create_order_line_item', array(__CLASS__, 'order_item_meta'), 10, 4);
        add_filter('woocommerce_order_item_display_meta_key', array(__CLASS__, 'admin_meta_labels'));
        add_filter('woocommerce_order_item_display_meta_value', array(__CLASS__, 'admin_meta_values'), 10, 3);
        add_action('woocommerce_before_order_itemmeta', array(__CLASS__, 'admin_artwork_link'), 10, 3);
        add_filter('woocommerce_hidden_order_itemmeta', array(__CLASS__, 'hide_internal_meta'));
    }

    public static function sanitize_filename($name)
    {
        $base = wp_basename((string) $name);
        $base = preg_replace('/[^\w.\- ]+/u', '_', $base);
        $base = preg_replace('/\s+/', '-', $base);
        $base = ltrim($base, '.');
        return substr($base, 0, 120);
    }

    public static function validate_upload($name, $type, $size)
    {
        $clean = strtolower(self::sanitize_filename($name));
        $ext   = strrchr($clean, '.');
        $ok_ext = in_array($ext, array('.jpg', '.jpeg', '.png', '.pdf'), true);
        $ok_mime = in_array($type, array('image/jpeg', 'image/png', 'application/pdf'), true);
        if (! $ok_ext || ! $ok_mime) {
            return new WP_Error('pezi_file', __('Unsupported file. Please upload a JPG, PNG or PDF.', 'pezi-configurator'), array('status' => 400));
        }
        if ($size <= 0) {
            return new WP_Error('pezi_file', __('That file appears to be empty.', 'pezi-configurator'), array('status' => 400));
        }
        if ($size > 15 * 1024 * 1024) {
            return new WP_Error('pezi_file', __('File is too large (max 15 MB).', 'pezi-configurator'), array('status' => 400));
        }
        return true;
    }

    public static function validate_configuration($payload)
    {
        $countries = array('germany', 'netherlands', 'switzerland');
        $sizes     = array('s25', 's35', 's120');
        $power     = isset($payload['powerType']) ? sanitize_key($payload['powerType']) : '';
        if (! in_array($power, array('battery', 'plug'), true)) {
            return new WP_Error('pezi_invalid', __('Invalid power option.', 'pezi-configurator'), array('status' => 400));
        }
        $panels = isset($payload['panels']) && is_array($payload['panels']) ? $payload['panels'] : array();
        if (count($panels) < 1 || count($panels) > self::MAX_PANELS) {
            return new WP_Error('pezi_invalid', __('Invalid panel count.', 'pezi-configurator'), array('status' => 400));
        }

        $clean_panels = array();
        $size_rank    = array('s25' => 0, 's35' => 1, 's120' => 2);
        $previous     = -1;
        foreach ($panels as $index => $panel) {
            $country = isset($panel['country']) ? sanitize_key($panel['country']) : '';
            $size    = isset($panel['size']) ? sanitize_key($panel['size']) : '';
            if (! in_array($country, $countries, true) || ! in_array($size, $sizes, true)) {
                return new WP_Error('pezi_invalid', __('Invalid design or size.', 'pezi-configurator'), array('status' => 400));
            }
            $rank = $size_rank[$size];
            if ($rank < $previous) {
                return new WP_Error('pezi_invalid', __('Panel sizes must stay equal or increase toward the base.', 'pezi-configurator'), array('status' => 400));
            }
            $previous = $rank;
            $text     = isset($panel['customText']) ? (string) $panel['customText'] : '';
            $text     = wp_strip_all_tags($text);
            $text     = str_replace(array("\r\n", "\r"), "\n", $text);
            $text     = substr($text, 0, self::MAX_CHARS);
            $scale    = isset($panel['fontScale']) ? (float) $panel['fontScale'] : 1;
            $scale    = max(0.5, min(1.6, $scale));
            $target   = Pezi_Configurator_Settings::catalog_target($size, $power);
            if (! $target['product_id']) {
                return new WP_Error('pezi_catalog', __('This size is not mapped to a store product yet.', 'pezi-configurator'), array('status' => 409));
            }
            $clean_panels[] = array(
                'index'        => (int) $index,
                'id'           => sanitize_text_field(isset($panel['id']) ? $panel['id'] : 'panel-' . $index),
                'country'      => $country,
                'size'         => $size,
                'customText'   => $text,
                'fontScale'    => $scale,
                'product_id'   => (int) $target['product_id'],
                'variation_id' => (int) $target['variation_id'],
                'attribute'    => $target['attribute'],
            );
        }

        $artwork_ref  = isset($payload['artworkReference']) ? sanitize_text_field((string) $payload['artworkReference']) : '';
        $artwork_name = isset($payload['artworkFilename']) ? self::sanitize_filename((string) $payload['artworkFilename']) : '';
        $config_id    = isset($payload['configurationId']) ? sanitize_text_field((string) $payload['configurationId']) : '';
        if ($config_id === '') {
            $config_id = 'pezi-' . wp_generate_password(10, false, false);
        }

        return array(
            'version'          => 1,
            'powerType'        => $power,
            'artworkReference' => $artwork_ref !== '' ? $artwork_ref : null,
            'artworkFilename'  => $artwork_name !== '' ? $artwork_name : null,
            'configurationId'  => substr($config_id, 0, 64),
            'addNonce'         => wp_generate_password(12, false, false),
            'panels'           => $clean_panels,
        );
    }

    public static function restore_from_token()
    {
        if (! isset($_GET['pezi_add'])) {
            return;
        }
        if (! function_exists('WC')) {
            return;
        }
        $token = sanitize_text_field(wp_unslash($_GET['pezi_add']));
        $data  = get_transient('pezi_cfg_' . $token);
        if (! is_array($data)) {
            wc_add_notice(__('This configuration link has expired. Please add the lightbox to the cart again.', 'pezi-configurator'), 'error');
            wp_safe_redirect(function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/'));
            exit;
        }
        delete_transient('pezi_cfg_' . $token);

        if (is_null(WC()->cart)) {
            wc_load_cart();
        }

        $errors = 0;
        foreach ($data['panels'] as $panel) {
            $item_data = array(
                'pezi_configuration_id' => $data['configurationId'],
                'pezi_stack_id'         => $data['configurationId'],
                'pezi_add_nonce'        => $data['addNonce'],
                'pezi_panel_index'      => $panel['index'] + 1,
                'pezi_panel_count'      => count($data['panels']),
                'pezi_country'          => $panel['country'],
                'pezi_size'             => $panel['size'],
                'pezi_power'            => $data['powerType'],
                'pezi_text'             => $panel['customText'],
                'pezi_font_scale'       => $panel['fontScale'],
                'pezi_artwork_ref'      => $data['artworkReference'],
                'pezi_artwork_name'     => $data['artworkFilename'],
                'unique_key'            => $data['configurationId'] . '|' . $data['addNonce'] . '|' . $panel['index'],
            );

            $variation_attrs = array();
            if (! empty($panel['attribute']['name'])) {
                $slug = 'attribute_' . sanitize_title($panel['attribute']['name']);
                $variation_attrs[$slug] = $panel['attribute']['value'];
            }

            $added = WC()->cart->add_to_cart(
                (int) $panel['product_id'],
                1,
                (int) $panel['variation_id'],
                $variation_attrs,
                $item_data
            );
            if (! $added) {
                $errors++;
            }
        }

        if ($errors) {
            wc_add_notice(__('Some lamps could not be added. Check that product and variation IDs are mapped in PEZI Configurator settings.', 'pezi-configurator'), 'error');
        } else {
            wc_add_notice(__('Your PEZI lightbox configuration was added to the cart.', 'pezi-configurator'), 'success');
        }

        wp_safe_redirect(wc_get_cart_url());
        exit;
    }

    public static function unique_cart_item($cart_item_data, $product_id, $variation_id)
    {
        unset($product_id, $variation_id);
        return $cart_item_data;
    }

    public static function prevent_merge_key($cart_item_data, $product_id, $variation_id)
    {
        unset($product_id, $variation_id);
        if (! empty($cart_item_data['unique_key'])) {
            $cart_item_data['unique_key'] = sanitize_text_field($cart_item_data['unique_key']);
        }
        return $cart_item_data;
    }

    public static function cart_item_display($item_data, $cart_item)
    {
        if (empty($cart_item['pezi_configuration_id'])) {
            return $item_data;
        }
        $rows = array(
            'pezi_panel_index' => array(
                'label' => __('Lamp', 'pezi-configurator'),
                'value' => sprintf(
                    '%s / %s',
                    isset($cart_item['pezi_panel_index']) ? (int) $cart_item['pezi_panel_index'] : 1,
                    isset($cart_item['pezi_panel_count']) ? (int) $cart_item['pezi_panel_count'] : 1
                ),
            ),
            'pezi_country' => array(
                'label' => __('Design', 'pezi-configurator'),
                'value' => self::country_label(isset($cart_item['pezi_country']) ? $cart_item['pezi_country'] : ''),
            ),
            'pezi_size' => array(
                'label' => __('Size', 'pezi-configurator'),
                'value' => self::size_label(isset($cart_item['pezi_size']) ? $cart_item['pezi_size'] : ''),
            ),
            'pezi_power' => array(
                'label' => __('Power', 'pezi-configurator'),
                'value' => (isset($cart_item['pezi_power']) && $cart_item['pezi_power'] === 'plug')
                    ? __('Plug-in (cable)', 'pezi-configurator')
                    : __('Battery', 'pezi-configurator'),
            ),
            'pezi_text' => array(
                'label' => __('Custom text', 'pezi-configurator'),
                'value' => isset($cart_item['pezi_text']) ? $cart_item['pezi_text'] : '',
            ),
            'pezi_artwork_name' => array(
                'label' => __('Artwork', 'pezi-configurator'),
                'value' => isset($cart_item['pezi_artwork_name']) ? $cart_item['pezi_artwork_name'] : '',
            ),
        );
        foreach ($rows as $row) {
            if ($row['value'] === '' || $row['value'] === null) {
                continue;
            }
            $item_data[] = array(
                'key'   => $row['label'],
                'value' => str_replace("\n", ' / ', wp_strip_all_tags((string) $row['value'])),
            );
        }
        return $item_data;
    }

    public static function order_item_meta($item, $cart_item_key, $values, $order)
    {
        unset($cart_item_key, $order);
        if (empty($values['pezi_configuration_id'])) {
            return;
        }
        $keys = array(
            'pezi_configuration_id',
            'pezi_stack_id',
            'pezi_panel_index',
            'pezi_panel_count',
            'pezi_country',
            'pezi_size',
            'pezi_power',
            'pezi_text',
            'pezi_font_scale',
            'pezi_artwork_ref',
            'pezi_artwork_name',
        );
        foreach ($keys as $key) {
            if (! isset($values[$key]) || $values[$key] === '' || $values[$key] === null) {
                continue;
            }
            $item->add_meta_data($key, $values[$key], true);
        }
    }

    public static function admin_meta_labels($display_key)
    {
        $labels = array(
            'pezi_configuration_id' => __('Configuration ID', 'pezi-configurator'),
            'pezi_stack_id'         => __('Stack ID', 'pezi-configurator'),
            'pezi_panel_index'      => __('Lamp position', 'pezi-configurator'),
            'pezi_panel_count'      => __('Lamp count', 'pezi-configurator'),
            'pezi_country'          => __('Design', 'pezi-configurator'),
            'pezi_size'             => __('Size', 'pezi-configurator'),
            'pezi_power'            => __('Power', 'pezi-configurator'),
            'pezi_text'             => __('Custom text', 'pezi-configurator'),
            'pezi_font_scale'       => __('Text size', 'pezi-configurator'),
            'pezi_artwork_name'     => __('Artwork', 'pezi-configurator'),
            'pezi_artwork_ref'      => __('Artwork reference', 'pezi-configurator'),
        );
        return isset($labels[$display_key]) ? $labels[$display_key] : $display_key;
    }

    public static function admin_meta_values($display_value, $meta, $item)
    {
        unset($item);
        if (! $meta || empty($meta->key)) {
            return $display_value;
        }
        if ($meta->key === 'pezi_country') {
            return esc_html(self::country_label((string) $meta->value));
        }
        if ($meta->key === 'pezi_size') {
            return esc_html(self::size_label((string) $meta->value));
        }
        if ($meta->key === 'pezi_power') {
            return esc_html($meta->value === 'plug' ? __('Plug-in (cable)', 'pezi-configurator') : __('Battery', 'pezi-configurator'));
        }
        if ($meta->key === 'pezi_text') {
            return nl2br(esc_html((string) $meta->value));
        }
        return $display_value;
    }

    public static function hide_internal_meta($hidden)
    {
        $hidden[] = 'pezi_add_nonce';
        $hidden[] = 'unique_key';
        return $hidden;
    }

    public static function admin_artwork_link($item_id, $item, $product)
    {
        unset($item_id, $product);
        if (! $item || ! is_callable(array($item, 'get_meta'))) {
            return;
        }
        $ref = (string) $item->get_meta('pezi_artwork_ref', true);
        if ($ref === '' || strpos($ref, 'pezi-att:') !== 0) {
            return;
        }
        $attach_id = absint(substr($ref, strlen('pezi-att:')));
        if (! $attach_id || ! current_user_can('edit_shop_orders')) {
            return;
        }
        $url  = get_edit_post_link($attach_id, 'raw');
        $file = get_attached_file($attach_id);
        $name = $item->get_meta('pezi_artwork_name', true);
        if (! $url) {
            return;
        }
        echo '<div class="pezi-artwork-admin"><strong>' . esc_html__('Artwork file', 'pezi-configurator') . ':</strong> ';
        echo '<a href="' . esc_url($url) . '">' . esc_html($name ? $name : basename((string) $file)) . '</a></div>';
    }

    private static function country_label($id)
    {
        $map = array(
            'germany'     => __('Germany', 'pezi-configurator'),
            'netherlands' => __('Netherlands', 'pezi-configurator'),
            'switzerland' => __('Switzerland', 'pezi-configurator'),
        );
        return isset($map[$id]) ? $map[$id] : $id;
    }

    private static function size_label($id)
    {
        $map = array(
            's25'  => '25 cm',
            's35'  => '35 cm',
            's120' => '120 cm',
        );
        return isset($map[$id]) ? $map[$id] : $id;
    }
}

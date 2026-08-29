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
    const META_PREFIX     = 'pezi_';
    const MAX_CHARS       = 500;
    const MAX_PANELS      = 6;
    const MAX_LINES       = 12;
    const SCHEMA_VERSION  = 1;
    const RESTORE_TTL     = 15 * MINUTE_IN_SECONDS;
    const OPTION_PREFIX   = 'pezi_restore_';

    public static function init()
    {
        add_action('template_redirect', array(__CLASS__, 'restore_from_token'));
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

    public static function store_restore_token(array $validated)
    {
        $token = wp_generate_password(32, false, false);
        $ok    = add_option(
            self::OPTION_PREFIX . $token,
            array(
                'expires' => time() + self::RESTORE_TTL,
                'payload' => $validated,
            ),
            '',
            'no'
        );
        if (! $ok) {
            return new WP_Error('pezi_token', __('Could not prepare the cart. Please try again.', 'pezi-configurator'), array('status' => 500));
        }
        return $token;
    }

    /**
     * Atomically consume a one-time restore token. Enumeration of unused
     * tokens is impractical (32-char CSPRNG). Replay after consume fails.
     */
    public static function consume_restore_token($token)
    {
        global $wpdb;
        $token = preg_replace('/[^A-Za-z0-9]/', '', (string) $token);
        if (strlen($token) < 16) {
            return null;
        }
        $name = self::OPTION_PREFIX . $token;
        $row  = $wpdb->get_row(
            $wpdb->prepare(
                "SELECT option_id, option_value FROM {$wpdb->options} WHERE option_name = %s LIMIT 1",
                $name
            )
        );
        if (! $row) {
            return null;
        }
        $deleted = $wpdb->delete($wpdb->options, array('option_id' => (int) $row->option_id), array('%d'));
        if (! $deleted) {
            return null;
        }
        wp_cache_delete($name, 'options');
        $data = maybe_unserialize($row->option_value);
        if (! is_array($data) || empty($data['payload']) || ! is_array($data['payload'])) {
            return null;
        }
        if (empty($data['expires']) || (int) $data['expires'] < time()) {
            return null;
        }
        return $data['payload'];
    }

    /**
     * Returns a normalised `pezi-att:<id>` string, '' when absent, or WP_Error
     * when the reference does not resolve to a stored PEZI artwork.
     */
    private static function validated_artwork_reference($raw)
    {
        $reference = sanitize_text_field((string) $raw);
        if ($reference === '') {
            return '';
        }
        $attach_id = Pezi_Configurator_Artwork::parse_reference($reference);
        if (! $attach_id || ! Pezi_Configurator_Artwork::is_valid_stored($attach_id)) {
            return new WP_Error('pezi_artwork', __('Artwork reference is not valid.', 'pezi-configurator'), array('status' => 400));
        }
        return 'pezi-att:' . $attach_id;
    }

    public static function validate_configuration($payload)
    {
        $version = isset($payload['version']) ? (int) $payload['version'] : self::SCHEMA_VERSION;
        if ($version !== self::SCHEMA_VERSION) {
            return new WP_Error('pezi_schema', __('Unsupported configuration version.', 'pezi-configurator'), array('status' => 400));
        }

        $countries = array('france', 'germany', 'netherlands', 'switzerland');
        $sizes     = array('s25', 's35', 's120');
        $power     = isset($payload['powerType']) ? sanitize_key($payload['powerType']) : '';
        if (! in_array($power, array('battery', 'plug'), true)) {
            return new WP_Error('pezi_invalid', __('Invalid power option.', 'pezi-configurator'), array('status' => 400));
        }
        $panels = isset($payload['panels']) && is_array($payload['panels']) ? $payload['panels'] : array();
        if (count($panels) < 1 || count($panels) > self::MAX_PANELS) {
            return new WP_Error('pezi_invalid', __('Invalid panel count.', 'pezi-configurator'), array('status' => 400));
        }

        // Sizes are chosen per lamp and are deliberately unordered — see SIZE_ORDER
        // in src/config/sizes.ts. Do not reinstate a neighbour rank check here alone.
        $clean_panels = array();
        foreach ($panels as $index => $panel) {
            $country = isset($panel['country']) ? sanitize_key($panel['country']) : '';
            $size    = isset($panel['size']) ? sanitize_key($panel['size']) : '';
            if (! in_array($country, $countries, true) || ! in_array($size, $sizes, true)) {
                return new WP_Error('pezi_invalid', __('Invalid design or size.', 'pezi-configurator'), array('status' => 400));
            }
            $text     = isset($panel['customText']) ? (string) $panel['customText'] : '';
            $text     = wp_strip_all_tags($text);
            $text     = str_replace(array("\r\n", "\r"), "\n", $text);
            if (function_exists('mb_strlen')) {
                $len = mb_strlen($text, 'UTF-8');
            } else {
                $len = strlen($text);
            }
            if ($len > self::MAX_CHARS) {
                return new WP_Error('pezi_text', __('Custom text is too long.', 'pezi-configurator'), array('status' => 400));
            }
            $line_count = substr_count($text, "\n") + 1;
            if ($text !== '' && $line_count > self::MAX_LINES) {
                return new WP_Error('pezi_text', __('Custom text has too many lines.', 'pezi-configurator'), array('status' => 400));
            }
            $scale = isset($panel['fontScale']) ? (float) $panel['fontScale'] : 1;
            if ($scale < 0.5 || $scale > 1.6) {
                return new WP_Error('pezi_invalid', __('Invalid text size.', 'pezi-configurator'), array('status' => 400));
            }
            $target = Pezi_Configurator_Settings::catalog_target($size, $power);
            if (! $target['product_id']) {
                return new WP_Error('pezi_catalog', __('This size is not mapped to a store product yet.', 'pezi-configurator'), array('status' => 409));
            }
            $purchasable = self::preflight_product($target);
            if (is_wp_error($purchasable)) {
                return $purchasable;
            }
            // One customer file per lamp. Each reference is verified against the
            // media library independently before it can reach an order line.
            $panel_ref = self::validated_artwork_reference(isset($panel['artworkReference']) ? $panel['artworkReference'] : '');
            if (is_wp_error($panel_ref)) {
                return $panel_ref;
            }
            $panel_name = isset($panel['artworkFilename']) ? self::sanitize_filename((string) $panel['artworkFilename']) : '';

            $clean_panels[] = array(
                'index'            => (int) $index,
                'id'               => sanitize_text_field(isset($panel['id']) ? $panel['id'] : 'panel-' . $index),
                'country'          => $country,
                'size'             => $size,
                'customText'       => $text,
                'fontScale'        => $scale,
                'artworkReference' => $panel_ref !== '' ? $panel_ref : null,
                'artworkFilename'  => $panel_name !== '' ? $panel_name : null,
                'product_id'       => (int) $target['product_id'],
                'variation_id'     => (int) $target['variation_id'],
                'attribute'        => $target['attribute'],
            );
        }

        // Stack-level fields remain for reporting and for any integration still
        // reading a single artwork; the per-panel values are authoritative.
        $artwork_ref = self::validated_artwork_reference(isset($payload['artworkReference']) ? $payload['artworkReference'] : '');
        if (is_wp_error($artwork_ref)) {
            return $artwork_ref;
        }
        $artwork_name = isset($payload['artworkFilename']) ? self::sanitize_filename((string) $payload['artworkFilename']) : '';

        $config_id = isset($payload['configurationId']) ? sanitize_text_field((string) $payload['configurationId']) : '';
        if ($config_id === '') {
            $config_id = 'pezi-' . wp_generate_password(10, false, false);
        }

        return array(
            'version'          => self::SCHEMA_VERSION,
            'powerType'        => $power,
            'artworkReference' => $artwork_ref !== '' ? $artwork_ref : null,
            'artworkFilename'  => $artwork_name !== '' ? $artwork_name : null,
            'configurationId'  => substr($config_id, 0, 64),
            'stackInstanceId'  => 'pezi-stack-' . wp_generate_password(16, false, false),
            'addNonce'         => wp_generate_password(12, false, false),
            'panels'           => $clean_panels,
        );
    }

    public static function preflight_product(array $target)
    {
        if (! function_exists('wc_get_product')) {
            return new WP_Error('pezi_catalog', __('WooCommerce is not active.', 'pezi-configurator'), array('status' => 503));
        }
        $product_id   = absint($target['product_id']);
        $variation_id = absint($target['variation_id']);
        $product      = wc_get_product($variation_id ? $variation_id : $product_id);
        if (! $product) {
            return new WP_Error('pezi_catalog', __('A mapped product is missing in WooCommerce.', 'pezi-configurator'), array('status' => 409));
        }
        if ($variation_id) {
            if ($product->get_parent_id() !== $product_id) {
                return new WP_Error('pezi_catalog', __('A mapped variation does not belong to its parent product.', 'pezi-configurator'), array('status' => 409));
            }
        }
        if (! $product->is_purchasable()) {
            return new WP_Error('pezi_catalog', __('A mapped product cannot be purchased.', 'pezi-configurator'), array('status' => 409));
        }
        if (! $product->is_in_stock()) {
            return new WP_Error('pezi_catalog', __('A mapped product is out of stock.', 'pezi-configurator'), array('status' => 409));
        }
        return true;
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
        $data  = self::consume_restore_token($token);
        if (! is_array($data) || empty($data['panels']) || ! is_array($data['panels'])) {
            wc_add_notice(__('This configuration link has expired. Please add the lightbox to the cart again.', 'pezi-configurator'), 'error');
            wp_safe_redirect(function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/'));
            exit;
        }

        if (is_null(WC()->cart)) {
            wc_load_cart();
        }

        foreach ($data['panels'] as $panel) {
            $check = self::preflight_product($panel);
            if (is_wp_error($check)) {
                wc_add_notice($check->get_error_message(), 'error');
                wp_safe_redirect(wc_get_cart_url());
                exit;
            }
        }

        $added_keys = array();
        $stack_id   = isset($data['stackInstanceId']) ? sanitize_text_field($data['stackInstanceId']) : ('pezi-stack-' . wp_generate_password(16, false, false));
        $count      = count($data['panels']);

        foreach ($data['panels'] as $panel) {
            $item_data = array(
                'pezi_configuration_id'  => $data['configurationId'],
                'pezi_stack_instance_id' => $stack_id,
                'pezi_stack_id'          => $stack_id,
                'pezi_add_nonce'         => isset($data['addNonce']) ? $data['addNonce'] : '',
                'pezi_panel_index'       => $panel['index'] + 1,
                'pezi_panel_count'       => $count,
                'pezi_country'           => $panel['country'],
                'pezi_size'              => $panel['size'],
                'pezi_power'             => $data['powerType'],
                'pezi_text'              => $panel['customText'],
                'pezi_font_scale'        => $panel['fontScale'],
                'pezi_artwork_ref'       => isset($panel['artworkReference']) ? $panel['artworkReference'] : null,
                'pezi_artwork_name'      => isset($panel['artworkFilename']) ? $panel['artworkFilename'] : null,
                'unique_key'             => $stack_id . '|' . $panel['index'] . '|' . $data['configurationId'] . '|' . $data['powerType'],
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
                foreach ($added_keys as $key) {
                    WC()->cart->remove_cart_item($key);
                }
                wc_add_notice(__('The lightbox could not be added. The cart was left unchanged.', 'pezi-configurator'), 'error');
                wp_safe_redirect(wc_get_cart_url());
                exit;
            }
            $added_keys[] = $added;
        }

        wc_add_notice(__('Your PEZI lightbox configuration was added to the cart.', 'pezi-configurator'), 'success');
        wp_safe_redirect(wc_get_cart_url());
        exit;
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
                'value' => self::power_label(isset($cart_item['pezi_power']) ? $cart_item['pezi_power'] : ''),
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
            'pezi_stack_instance_id',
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
            'pezi_configuration_id'  => __('Configuration ID', 'pezi-configurator'),
            'pezi_stack_instance_id' => __('Stack instance', 'pezi-configurator'),
            'pezi_stack_id'          => __('Stack ID', 'pezi-configurator'),
            'pezi_panel_index'       => __('Lamp position', 'pezi-configurator'),
            'pezi_panel_count'       => __('Lamp count', 'pezi-configurator'),
            'pezi_country'           => __('Design', 'pezi-configurator'),
            'pezi_size'              => __('Size', 'pezi-configurator'),
            'pezi_power'             => __('Power', 'pezi-configurator'),
            'pezi_text'              => __('Custom text', 'pezi-configurator'),
            'pezi_font_scale'        => __('Text size', 'pezi-configurator'),
            'pezi_artwork_name'      => __('Artwork', 'pezi-configurator'),
            'pezi_artwork_ref'       => __('Artwork reference', 'pezi-configurator'),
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
            return esc_html(self::power_label((string) $meta->value));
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
        if (! Pezi_Configurator_Artwork::can_download()) {
            return;
        }
        $ref = (string) $item->get_meta('pezi_artwork_ref', true);
        $attach_id = Pezi_Configurator_Artwork::parse_reference($ref);
        if (! $attach_id || ! Pezi_Configurator_Artwork::is_valid_stored($attach_id)) {
            return;
        }
        $url  = Pezi_Configurator_Artwork::download_url($attach_id);
        $name = $item->get_meta('pezi_artwork_name', true);
        echo '<div class="pezi-artwork-admin"><strong>' . esc_html__('Artwork file', 'pezi-configurator') . ':</strong> ';
        echo '<a href="' . esc_url($url) . '">' . esc_html($name ? $name : ('pezi-att:' . $attach_id)) . '</a></div>';
    }

    private static function country_label($id)
    {
        $map = array(
            'france'      => __('France', 'pezi-configurator'),
            'germany'     => __('Germany', 'pezi-configurator'),
            'netherlands' => __('Netherlands', 'pezi-configurator'),
            'switzerland' => __('Switzerland', 'pezi-configurator'),
        );
        return isset($map[$id]) ? $map[$id] : $id;
    }

    private static function power_label($id)
    {
        return $id === 'plug'
            ? __('Plug-in / À brancher', 'pezi-configurator')
            : __('Portable / Battery', 'pezi-configurator');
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

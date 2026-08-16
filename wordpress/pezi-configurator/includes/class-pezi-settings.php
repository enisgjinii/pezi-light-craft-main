<?php
/**
 * Plugin settings. Defaults come from the public pezi.fr Store API inspection
 * (17 Aug 2026) and can be changed without touching the configurator.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Settings
{
    const OPTION = 'pezi_configurator_options';

    public static function init()
    {
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_init', array(__CLASS__, 'register'));
    }

    public static function defaults()
    {
        return array(
            'configurator_url' => 'https://pezi-light-craft-main.vercel.app',
            'plugin_secret'    => '',
            'allowed_origins'  => "https://pezi.fr\nhttps://www.pezi.fr\nhttps://pezi-light-craft-main.vercel.app\nhttp://localhost:3000\nhttp://127.0.0.1:3000",
            'embed_on_products' => 1,
            'hide_native_cart' => 1,
            'product_s25'      => 11215,
            'product_s35'      => 11528,
            'product_s120'     => 11611,
            'var_s25_battery'  => 11428,
            'var_s25_plug'     => 11429,
            'var_s35_battery'  => 11529,
            'var_s35_plug'     => 11530,
            'var_s120_battery' => 0,
            'var_s120_plug'    => 0,
        );
    }

    public static function install_defaults()
    {
        if (! get_option(self::OPTION)) {
            add_option(self::OPTION, self::defaults());
        }
    }

    public static function get($key, $fallback = '')
    {
        $options = wp_parse_args((array) get_option(self::OPTION, array()), self::defaults());
        return isset($options[$key]) ? $options[$key] : $fallback;
    }

    public static function catalog_target($size, $power)
    {
        $size = sanitize_key($size);
        $power = $power === 'plug' ? 'plug' : 'battery';
        $product = absint(self::get('product_' . $size, 0));
        $variation = absint(self::get('var_' . $size . '_' . $power, 0));
        return array(
            'product_id'   => $product,
            'variation_id' => $variation,
            'attribute'    => $variation ? array(
                'name'  => 'Alimentation',
                'value' => $power === 'plug' ? 'À brancher' : 'Portable',
            ) : null,
        );
    }

    public static function allowed_origins()
    {
        $raw = (string) self::get('allowed_origins', '');
        $lines = preg_split('/\r\n|\r|\n/', $raw);
        $origins = array();
        foreach ($lines as $line) {
            $line = esc_url_raw(trim($line));
            if ($line) {
                $origins[] = untrailingslashit($line);
            }
        }
        return array_values(array_unique($origins));
    }

    public static function origin_allowed($origin)
    {
        $origin = untrailingslashit(esc_url_raw($origin));
        if (! $origin) {
            return false;
        }
        return in_array($origin, self::allowed_origins(), true);
    }

    public static function menu()
    {
        add_options_page(
            __('PEZI Configurator', 'pezi-configurator'),
            __('PEZI Configurator', 'pezi-configurator'),
            'manage_options',
            'pezi-configurator',
            array(__CLASS__, 'render')
        );
    }

    public static function register()
    {
        register_setting(
            'pezi_configurator',
            self::OPTION,
            array(
                'type'              => 'array',
                'sanitize_callback' => array(__CLASS__, 'sanitize'),
            )
        );
    }

    public static function sanitize($input)
    {
        $defaults = self::defaults();
        $out = array();
        foreach ($defaults as $key => $default) {
            if (! isset($input[$key])) {
                $out[$key] = is_int($default) ? 0 : '';
                continue;
            }
            if (is_int($default)) {
                $out[$key] = absint($input[$key]);
            } elseif ($key === 'allowed_origins') {
                $out[$key] = sanitize_textarea_field($input[$key]);
            } elseif ($key === 'configurator_url') {
                $out[$key] = esc_url_raw($input[$key]);
            } elseif ($key === 'plugin_secret') {
                $out[$key] = sanitize_text_field($input[$key]);
            } else {
                $out[$key] = sanitize_text_field($input[$key]);
            }
        }
        return $out;
    }

    public static function render()
    {
        if (! current_user_can('manage_options')) {
            return;
        }
        $o = wp_parse_args((array) get_option(self::OPTION, array()), self::defaults());
        echo '<div class="wrap"><h1>' . esc_html__('PEZI Lightbox Configurator', 'pezi-configurator') . '</h1>';
        echo '<form method="post" action="options.php">';
        settings_fields('pezi_configurator');
        echo '<table class="form-table" role="presentation">';
        self::row_text('configurator_url', __('Configurator URL', 'pezi-configurator'), $o['configurator_url']);
        self::row_text('plugin_secret', __('Shared secret (server-only)', 'pezi-configurator'), $o['plugin_secret']);
        echo '<tr><th>' . esc_html__('Allowed origins', 'pezi-configurator') . '</th><td>';
        echo '<textarea name="' . esc_attr(self::OPTION) . '[allowed_origins]" rows="6" class="large-text code">' . esc_textarea($o['allowed_origins']) . '</textarea></td></tr>';
        self::row_checkbox('embed_on_products', __('Embed on mapped product pages', 'pezi-configurator'), $o['embed_on_products']);
        self::row_checkbox('hide_native_cart', __('Hide native Add to cart on mapped products', 'pezi-configurator'), $o['hide_native_cart']);
        foreach (array('s25' => '25 cm', 's35' => '35 cm', 's120' => '120 cm') as $size => $label) {
            self::row_text('product_' . $size, sprintf(__('Product ID (%s)', 'pezi-configurator'), $label), $o['product_' . $size]);
            self::row_text('var_' . $size . '_battery', sprintf(__('Portable variation (%s)', 'pezi-configurator'), $label), $o['var_' . $size . '_battery']);
            self::row_text('var_' . $size . '_plug', sprintf(__('Plug-in variation (%s)', 'pezi-configurator'), $label), $o['var_' . $size . '_plug']);
        }
        echo '</table>';
        submit_button();
        echo '</form></div>';
    }

    private static function row_text($key, $label, $value)
    {
        echo '<tr><th><label for="pezi-' . esc_attr($key) . '">' . esc_html($label) . '</label></th><td>';
        echo '<input id="pezi-' . esc_attr($key) . '" class="regular-text" type="text" name="' . esc_attr(self::OPTION) . '[' . esc_attr($key) . ']" value="' . esc_attr((string) $value) . '" />';
        echo '</td></tr>';
    }

    private static function row_checkbox($key, $label, $value)
    {
        echo '<tr><th>' . esc_html($label) . '</th><td>';
        echo '<label><input type="checkbox" name="' . esc_attr(self::OPTION) . '[' . esc_attr($key) . ']" value="1" ' . checked(1, (int) $value, false) . ' /> ' . esc_html($label) . '</label>';
        echo '</td></tr>';
    }
}

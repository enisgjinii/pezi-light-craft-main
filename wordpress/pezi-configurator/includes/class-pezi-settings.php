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
        add_action('admin_init', array(__CLASS__, 'register'));
        add_filter('option_page_capability_pezi_configurator', array(__CLASS__, 'capability'));
        add_filter('allowed_options', array(__CLASS__, 'allowed_options'));
    }

    /**
     * Store managers when WooCommerce is present; otherwise administrators.
     * Editors and authors are never granted this.
     */
    public static function capability()
    {
        if (class_exists('WooCommerce')) {
            return 'manage_woocommerce';
        }
        return 'manage_options';
    }

    public static function user_can_manage()
    {
        return current_user_can(self::capability()) || current_user_can('manage_options');
    }

    /**
     * Ensure the Settings API option group is writable with our capability.
     *
     * @param array $allowed Allowed options.
     * @return array
     */
    public static function allowed_options($allowed)
    {
        if (! is_array($allowed)) {
            return $allowed;
        }
        if (! isset($allowed['pezi_configurator']) || ! is_array($allowed['pezi_configurator'])) {
            $allowed['pezi_configurator'] = array();
        }
        if (! in_array(self::OPTION, $allowed['pezi_configurator'], true)) {
            $allowed['pezi_configurator'][] = self::OPTION;
        }
        return $allowed;
    }

    public static function defaults()
    {
        return array(
            'configurator_url'      => 'https://pezi-light-craft-main.vercel.app',
            'plugin_secret'         => '',
            'allowed_origins'       => "https://pezi.fr\nhttps://www.pezi.fr\nhttps://pezi-light-craft-main.vercel.app",
            'embed_on_products'     => 0,
            'hide_native_cart'      => 0,
            'product_s25'           => 11215,
            'product_s35'           => 11528,
            'product_s120'          => 11611,
            'var_s25_battery'       => 11428,
            'var_s25_plug'          => 11429,
            'var_s35_battery'       => 11529,
            'var_s35_plug'          => 11530,
            'var_s120_battery'      => 0,
            'var_s120_plug'         => 0,
            's120_simple_confirmed' => 0,
            'copy_bundle'           => array(
                'version'    => 0,
                'updated_at' => '',
                'updated_by' => '',
                'languages'  => array(),
            ),
        );
    }

    public static function install_defaults()
    {
        if (! get_option(self::OPTION)) {
            add_option(self::OPTION, self::defaults());
        }
        if (! wp_next_scheduled(Pezi_Configurator_Artwork::CRON_HOOK)) {
            wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', Pezi_Configurator_Artwork::CRON_HOOK);
        }
    }

    public static function get($key, $fallback = '')
    {
        $options = wp_parse_args((array) get_option(self::OPTION, array()), self::defaults());
        return isset($options[$key]) ? $options[$key] : $fallback;
    }

    /**
     * @param array{version:int,updated_at:string,updated_by:string,languages:array<string,array<string,string>>} $bundle Copy bundle.
     */
    public static function update_copy_bundle($bundle)
    {
        $options = wp_parse_args((array) get_option(self::OPTION, array()), self::defaults());
        $options['copy_bundle'] = $bundle;
        update_option(self::OPTION, $options);
    }

    /**
     * Shared secret: wp-config PEZI_PLUGIN_SECRET wins, then settings.
     * Never expose the value to the studio frontend.
     */
    public static function plugin_secret()
    {
        if (defined('PEZI_PLUGIN_SECRET') && is_string(PEZI_PLUGIN_SECRET) && PEZI_PLUGIN_SECRET !== '') {
            return (string) PEZI_PLUGIN_SECRET;
        }
        $from_env = getenv('PEZI_PLUGIN_SECRET');
        if (is_string($from_env) && $from_env !== '') {
            return $from_env;
        }
        return trim((string) self::get('plugin_secret', ''));
    }

    public static function secret_configured()
    {
        return self::plugin_secret() !== '';
    }

    /**
     * Where the active secret comes from. Never includes the value.
     *
     * @return string wp-config|environment|settings|missing
     */
    public static function secret_source()
    {
        if (defined('PEZI_PLUGIN_SECRET') && is_string(PEZI_PLUGIN_SECRET) && PEZI_PLUGIN_SECRET !== '') {
            return 'wp-config';
        }
        $from_env = getenv('PEZI_PLUGIN_SECRET');
        if (is_string($from_env) && $from_env !== '') {
            return 'environment';
        }
        if (trim((string) self::get('plugin_secret', '')) !== '') {
            return 'settings';
        }
        return 'missing';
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
            $line = untrailingslashit(esc_url_raw(trim($line)));
            if ($line) {
                $origins[] = $line;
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

    public static function configurator_origin()
    {
        $url = untrailingslashit(esc_url_raw((string) self::get('configurator_url', '')));
        if ($url === '') {
            return '';
        }
        $parts = wp_parse_url($url);
        if (empty($parts['scheme']) || empty($parts['host'])) {
            return '';
        }
        $origin = $parts['scheme'] . '://' . $parts['host'];
        if (! empty($parts['port'])) {
            $origin .= ':' . $parts['port'];
        }
        return $origin;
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
        if (! is_array($input)) {
            $input = array();
        }
        $defaults = self::defaults();
        $existing = wp_parse_args((array) get_option(self::OPTION, array()), $defaults);
        $out      = $existing;
        $issues   = 0;

        foreach ($defaults as $key => $default) {
            if ($key === 'plugin_secret') {
                continue;
            }
            if (! isset($input[$key])) {
                continue;
            }
            if ($key === 'embed_on_products' || $key === 'hide_native_cart' || $key === 's120_simple_confirmed') {
                continue;
            }
            if (is_int($default)) {
                $out[$key] = absint($input[$key]);
            } elseif ($key === 'allowed_origins') {
                $out[$key] = self::sanitize_origins($input[$key], $issues);
            } elseif ($key === 'configurator_url') {
                $out[$key] = self::sanitize_configurator_url($input[$key], $issues);
            } else {
                $out[$key] = sanitize_text_field($input[$key]);
            }
        }

        if (isset($input['_pezi_flags'])) {
            $out['embed_on_products'] = ! empty($input['embed_on_products']) ? 1 : 0;
            $out['hide_native_cart']  = ! empty($input['hide_native_cart']) ? 1 : 0;
        }
        if (isset($input['_pezi_products_flags'])) {
            $out['s120_simple_confirmed'] = ! empty($input['s120_simple_confirmed']) ? 1 : 0;
        }

        if (array_key_exists('plugin_secret', $input)) {
            $incoming = sanitize_text_field((string) $input['plugin_secret']);
            if ($incoming !== '') {
                if (strlen($incoming) < 16) {
                    add_settings_error(
                        'pezi_configurator',
                        'pezi_secret_short',
                        __('The new secret was not saved: use at least 16 characters, or generate a secure secret.', 'pezi-configurator'),
                        'error'
                    );
                    $issues++;
                } else {
                    $out['plugin_secret'] = $incoming;
                }
            }
        }

        $incomplete = self::count_outstanding($out);
        if ($incomplete > 0) {
            add_settings_error(
                'pezi_configurator',
                'pezi_saved_attention',
                sprintf(
                    /* translators: %d: remaining setup items */
                    _n(
                        'Settings saved. %d integration item still requires attention.',
                        'Settings saved. %d integration items still require attention.',
                        $incomplete,
                        'pezi-configurator'
                    ),
                    $incomplete
                ),
                'warning'
            );
        }

        if (! empty($out['hide_native_cart']) && class_exists('Pezi_Configurator_Diagnostics')) {
            $live = Pezi_Configurator_Diagnostics::live_tests();
            if (! Pezi_Configurator_Diagnostics::test_ok($live['checkout'])) {
                add_settings_error(
                    'pezi_configurator',
                    'pezi_hide_cart_warn',
                    __('Native Add to Cart is now hidden. This is safer only after a real Add to Cart → Checkout test has been verified on Diagnostics.', 'pezi-configurator'),
                    'warning'
                );
            }
        }

        unset($issues);
        return $out;
    }

    private static function sanitize_configurator_url($value, &$issues)
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            $issues++;
            return '';
        }
        $url = esc_url_raw($raw);
        $parts = wp_parse_url($url);
        if (empty($parts['scheme']) || empty($parts['host']) || ! in_array($parts['scheme'], array('http', 'https'), true)) {
            add_settings_error(
                'pezi_configurator',
                'pezi_bad_url',
                __('Configurator URL was not saved: enter a full http(s) URL.', 'pezi-configurator'),
                'error'
            );
            $issues++;
            return (string) self::get('configurator_url', '');
        }
        if ($parts['scheme'] !== 'https') {
            add_settings_error(
                'pezi_configurator',
                'pezi_http_url',
                __('Configurator URL saved, but HTTPS is recommended for production.', 'pezi-configurator'),
                'warning'
            );
        }
        return $url;
    }

    private static function sanitize_origins($value, &$issues)
    {
        $raw   = sanitize_textarea_field((string) $value);
        $lines = preg_split('/\r\n|\r|\n/', $raw);
        $keep  = array();
        $star  = false;
        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }
            if ($line === '*' || $line === 'null') {
                $star = true;
                continue;
            }
            $url = untrailingslashit(esc_url_raw($line));
            if ($url) {
                $keep[] = $url;
            }
        }
        if ($star) {
            add_settings_error(
                'pezi_configurator',
                'pezi_star_origin',
                __('Wildcard origins (*) are not allowed and were removed.', 'pezi-configurator'),
                'error'
            );
            $issues++;
        }
        return implode("\n", array_values(array_unique($keep)));
    }

    public static function count_outstanding($options = null)
    {
        if (! is_array($options)) {
            $options = wp_parse_args((array) get_option(self::OPTION, array()), self::defaults());
        } else {
            $options = wp_parse_args($options, self::defaults());
        }
        $n = 0;
        $url = isset($options['configurator_url']) ? trim((string) $options['configurator_url']) : '';
        $parts = $url !== '' ? wp_parse_url(esc_url_raw($url)) : array();
        if (empty($parts['host'])) {
            $n++;
        }
        $secret_ok = (defined('PEZI_PLUGIN_SECRET') && is_string(PEZI_PLUGIN_SECRET) && PEZI_PLUGIN_SECRET !== '')
            || (is_string(getenv('PEZI_PLUGIN_SECRET')) && getenv('PEZI_PLUGIN_SECRET') !== '')
            || (isset($options['plugin_secret']) && trim((string) $options['plugin_secret']) !== '');
        if (! $secret_ok) {
            $n++;
        }
        foreach (array('product_s25', 'product_s35', 'product_s120') as $key) {
            if (absint($options[$key]) < 1) {
                $n++;
            }
        }
        if (! class_exists('WooCommerce')) {
            $n++;
        }
        return $n;
    }
}

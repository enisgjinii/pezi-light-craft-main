<?php
/**
 * Health, product mapping, and safe diagnostic tests for the admin UI.
 *
 * Live Add to Cart / Checkout / artwork download are never marked verified
 * unless a shop manager records that test explicitly.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Diagnostics
{
    const LIVE_OPTION = 'pezi_configurator_live_tests';
    const LAST_CHECK  = 'pezi_configurator_last_check';

    public static function sizes()
    {
        return array(
            's25'  => array(
                'label'            => '25 cm',
                'needs_variations' => true,
            ),
            's35'  => array(
                'label'            => '35 cm',
                'needs_variations' => true,
            ),
            's120' => array(
                'label'            => '120 cm',
                'needs_variations' => false,
            ),
        );
    }

    public static function live_tests()
    {
        $stored = get_option(self::LIVE_OPTION, array());
        if (! is_array($stored)) {
            $stored = array();
        }
        $defaults = array(
            'configurator_connection' => null,
            'product_mapping'         => null,
            'rest_availability'       => null,
            'add_to_cart'             => null,
            'checkout'                => null,
            'artwork_download'        => null,
        );
        return wp_parse_args($stored, $defaults);
    }

    public static function record_safe_test($key, $ok, $message = '')
    {
        $allowed = array('configurator_connection', 'product_mapping', 'rest_availability');
        if (! in_array($key, $allowed, true)) {
            return;
        }
        $tests         = self::live_tests();
        $tests[$key]   = array(
            'ok'      => $ok ? 1 : 0,
            'at'      => time(),
            'message' => sanitize_text_field($message),
        );
        update_option(self::LIVE_OPTION, $tests, false);
    }

    public static function record_live_verification($key)
    {
        $allowed = array('add_to_cart', 'checkout', 'artwork_download');
        if (! in_array($key, $allowed, true)) {
            return;
        }
        $tests       = self::live_tests();
        $tests[$key] = array(
            'ok'      => 1,
            'at'      => time(),
            'message' => __('Marked as verified by a store manager.', 'pezi-configurator'),
        );
        update_option(self::LIVE_OPTION, $tests, false);
    }

    public static function clear_live_verification($key)
    {
        $allowed = array('add_to_cart', 'checkout', 'artwork_download');
        if (! in_array($key, $allowed, true)) {
            return;
        }
        $tests = self::live_tests();
        $tests[$key] = null;
        update_option(self::LIVE_OPTION, $tests, false);
    }

    public static function mark_checked()
    {
        update_option(self::LAST_CHECK, time(), false);
    }

    public static function last_checked()
    {
        $ts = (int) get_option(self::LAST_CHECK, 0);
        return $ts > 0 ? $ts : 0;
    }

    public static function snapshot()
    {
        $options = wp_parse_args((array) get_option(Pezi_Configurator_Settings::OPTION, array()), Pezi_Configurator_Settings::defaults());
        $url     = trim((string) $options['configurator_url']);
        $url_info = self::analyze_url($url);
        $wc       = self::woocommerce_status();
        $products = self::product_map();
        $secret   = array(
            'configured' => Pezi_Configurator_Settings::secret_configured(),
            'source'     => Pezi_Configurator_Settings::secret_source(),
        );
        $origins  = Pezi_Configurator_Settings::allowed_origins();
        $cfg_origin = Pezi_Configurator_Settings::configurator_origin();
        $origin_ok  = $cfg_origin === '' || Pezi_Configurator_Settings::origin_allowed($cfg_origin);
        $rest       = self::rest_status();
        $uploads    = class_exists('Pezi_Configurator_Artwork') ? Pezi_Configurator_Artwork::counts() : array('pending' => 0, 'on_order' => 0);
        $live       = self::live_tests();
        $checklist  = self::checklist($wc, $url_info, $secret, $products, $rest, $live);
        $issues     = self::issues($wc, $url_info, $secret, $products, $origin_ok, $options, $live, $rest);
        $health     = self::overall_health($wc, $url_info, $secret, $products, $rest, $issues);
        $checkout   = self::checkout_status($health, $live);

        return array(
            'options'     => $options,
            'url'         => $url_info,
            'woocommerce' => $wc,
            'secret'      => $secret,
            'origins'     => $origins,
            'cfg_origin'  => $cfg_origin,
            'origin_ok'   => $origin_ok,
            'products'    => $products,
            'rest'        => $rest,
            'uploads'     => $uploads,
            'live'        => $live,
            'checklist'   => $checklist,
            'issues'      => $issues,
            'health'      => $health,
            'checkout'    => $checkout,
            'last_check'  => self::last_checked(),
        );
    }

    public static function analyze_url($url)
    {
        $url = trim((string) $url);
        $out = array(
            'raw'      => $url,
            'set'      => $url !== '',
            'valid'    => false,
            'https'    => false,
            'host'     => '',
            'open_url' => '',
        );
        if ($url === '') {
            return $out;
        }
        $sanitized = esc_url_raw($url);
        $parts     = wp_parse_url($sanitized);
        if (empty($parts['scheme']) || empty($parts['host'])) {
            return $out;
        }
        if (! in_array($parts['scheme'], array('http', 'https'), true)) {
            return $out;
        }
        $out['valid']    = true;
        $out['https']    = $parts['scheme'] === 'https';
        $out['host']     = $parts['host'];
        $out['open_url'] = $sanitized;
        $out['raw']      = $sanitized;
        return $out;
    }

    public static function woocommerce_status()
    {
        $active  = class_exists('WooCommerce');
        $version = $active && defined('WC_VERSION') ? WC_VERSION : '';
        $hpos    = false;
        $hpos_known = false;
        if ($active && class_exists('\Automattic\WooCommerce\Utilities\OrderUtil')) {
            $hpos_known = true;
            $hpos       = (bool) \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
        }
        return array(
            'active'     => $active,
            'version'    => $version,
            'hpos'       => $hpos,
            'hpos_known' => $hpos_known,
        );
    }

    /**
     * @return array<string,array>
     */
    public static function product_map()
    {
        $map   = array();
        $sizes = self::sizes();
        foreach ($sizes as $size => $meta) {
            $product_id = absint(Pezi_Configurator_Settings::get('product_' . $size, 0));
            $row        = array(
                'size'             => $size,
                'label'            => $meta['label'],
                'needs_variations' => ! empty($meta['needs_variations']),
                'product_id'       => $product_id,
                'product_name'     => '',
                'product_type'     => '',
                'product_status'   => 'missing',
                'product_ok'       => false,
                'edit_url'         => '',
                'view_url'         => '',
                'portable'         => self::variation_row($size, 'battery', $product_id, ! empty($meta['needs_variations'])),
                'plug'             => self::variation_row($size, 'plug', $product_id, ! empty($meta['needs_variations'])),
                'warning'          => '',
            );
            if (! class_exists('WooCommerce') || ! function_exists('wc_get_product')) {
                $row['product_status'] = $product_id ? 'unknown' : 'missing';
                $row['warning']        = __('WooCommerce is required to validate this mapping.', 'pezi-configurator');
                $map[$size]            = $row;
                continue;
            }
            if (! $product_id) {
                $row['product_status'] = 'missing';
                $map[$size]            = $row;
                continue;
            }
            $product = wc_get_product($product_id);
            if (! $product) {
                $row['product_status'] = 'missing';
                $map[$size]            = $row;
                continue;
            }
            $row['product_name']   = $product->get_name();
            $row['product_type']   = $product->get_type();
            $row['edit_url']       = get_edit_post_link($product_id, 'raw');
            $row['view_url']       = get_permalink($product_id);
            $status                = $product->get_status();
            $purchasable           = $product->is_purchasable();
            if ($status !== 'publish') {
                $row['product_status'] = 'unpublished';
            } elseif (! $purchasable && $row['needs_variations']) {
                $row['product_status'] = 'warning';
                $row['warning']        = __('Parent product exists but may not be purchasable until a variation is selected.', 'pezi-configurator');
                $row['product_ok']     = true;
            } else {
                $row['product_status'] = 'valid';
                $row['product_ok']     = true;
            }
            if ($size === 's120' && ! $row['needs_variations']) {
                if ((int) Pezi_Configurator_Settings::get('s120_simple_confirmed', 0) !== 1) {
                    $row['warning'] = __('120 cm is configured without Portable / Plug-in variations. Confirm this power rule with your catalogue before going live.', 'pezi-configurator');
                }
            }
            $map[$size] = $row;
        }
        return $map;
    }

    private static function variation_row($size, $power, $parent_id, $required)
    {
        $variation_id = absint(Pezi_Configurator_Settings::get('var_' . $size . '_' . $power, 0));
        $row          = array(
            'id'     => $variation_id,
            'status' => 'none',
            'label'  => '',
            'edit'   => '',
        );
        if (! $variation_id) {
            $row['status'] = $required ? 'missing' : 'none';
            return $row;
        }
        if (! class_exists('WooCommerce') || ! function_exists('wc_get_product')) {
            $row['status'] = 'unknown';
            return $row;
        }
        $variation = wc_get_product($variation_id);
        if (! $variation) {
            $row['status'] = 'missing';
            return $row;
        }
        $row['label'] = $variation->get_name();
        $row['edit']  = get_edit_post_link($variation_id, 'raw');
        if ($variation->get_parent_id() !== (int) $parent_id) {
            $row['status'] = 'wrong_parent';
            return $row;
        }
        if ($variation->get_status() !== 'publish') {
            $row['status'] = 'unpublished';
            return $row;
        }
        $row['status'] = 'valid';
        return $row;
    }

    public static function rest_status()
    {
        $routes   = array();
        $expected = array(
            array(
                'route'  => '/pezi/v1/session',
                'method' => 'GET',
                'auth'   => 'public',
                'label'  => __('Session', 'pezi-configurator'),
            ),
            array(
                'route'  => '/pezi/v1/artwork',
                'method' => 'POST',
                'auth'   => 'protected',
                'label'  => __('Artwork upload', 'pezi-configurator'),
            ),
            array(
                'route'  => '/pezi/v1/cart/add',
                'method' => 'POST',
                'auth'   => 'protected',
                'label'  => __('Add to cart', 'pezi-configurator'),
            ),
        );
        $registered = array();
        if (function_exists('rest_get_server')) {
            $all = rest_get_server()->get_routes();
            if (is_array($all)) {
                $registered = $all;
            }
        }
        $all_ok = true;
        foreach ($expected as $item) {
            $found          = isset($registered[$item['route']]);
            $item['found']  = $found;
            $item['url']    = rest_url(ltrim($item['route'], '/'));
            $routes[]       = $item;
            if (! $found) {
                $all_ok = false;
            }
        }
        return array(
            'ok'     => $all_ok && function_exists('rest_url'),
            'routes' => $routes,
            'namespace' => class_exists('Pezi_Configurator_REST') ? Pezi_Configurator_REST::NS : 'pezi/v1',
        );
    }

    public static function mapping_ok($products)
    {
        foreach ($products as $row) {
            if (! $row['product_ok']) {
                return false;
            }
            if ($row['needs_variations']) {
                if ($row['portable']['status'] !== 'valid' || $row['plug']['status'] !== 'valid') {
                    return false;
                }
            }
        }
        return true;
    }

    public static function mapping_issues_count($products)
    {
        $n = 0;
        foreach ($products as $row) {
            if (! $row['product_ok'] || $row['product_status'] === 'missing') {
                $n++;
            }
            if ($row['needs_variations']) {
                if ($row['portable']['status'] !== 'valid') {
                    $n++;
                }
                if ($row['plug']['status'] !== 'valid') {
                    $n++;
                }
            }
        }
        return $n;
    }

    private static function checklist($wc, $url_info, $secret, $products, $rest, $live)
    {
        $s120_confirmed = (int) Pezi_Configurator_Settings::get('s120_simple_confirmed', 0) === 1;
        $items          = array(
            array(
                'id'      => 'woocommerce',
                'label'   => __('WooCommerce is installed and active', 'pezi-configurator'),
                'done'    => ! empty($wc['active']),
                'live'    => false,
            ),
            array(
                'id'      => 'url',
                'label'   => __('Configurator URL is set and valid', 'pezi-configurator'),
                'done'    => ! empty($url_info['valid']),
                'live'    => false,
            ),
            array(
                'id'      => 'secret',
                'label'   => __('Shared plugin secret is configured', 'pezi-configurator'),
                'done'    => ! empty($secret['configured']),
                'live'    => false,
            ),
            array(
                'id'      => 'mapping',
                'label'   => __('25 / 35 / 120 cm products resolve in WooCommerce', 'pezi-configurator'),
                'done'    => self::mapping_ok($products),
                'live'    => false,
            ),
            array(
                'id'      => 's120',
                'label'   => __('120 cm power rule confirmed (simple product, no Portable / Plug-in variations)', 'pezi-configurator'),
                'done'    => $s120_confirmed,
                'live'    => false,
            ),
            array(
                'id'      => 'rest',
                'label'   => __('PEZI REST routes are registered', 'pezi-configurator'),
                'done'    => ! empty($rest['ok']),
                'live'    => false,
            ),
            array(
                'id'      => 'add_to_cart',
                'label'   => __('Live Add to Cart test recorded', 'pezi-configurator'),
                'done'    => self::test_ok($live['add_to_cart']),
                'live'    => true,
            ),
            array(
                'id'      => 'checkout',
                'label'   => __('Live Checkout test recorded', 'pezi-configurator'),
                'done'    => self::test_ok($live['checkout']),
                'live'    => true,
            ),
        );
        $done = 0;
        foreach ($items as $item) {
            if ($item['done']) {
                $done++;
            }
        }
        return array(
            'items' => $items,
            'done'  => $done,
            'total' => count($items),
        );
    }

    private static function issues($wc, $url_info, $secret, $products, $origin_ok, $options, $live, $rest)
    {
        $issues = array();
        if (empty($wc['active'])) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('WooCommerce is missing', 'pezi-configurator'),
                'text'   => __('Install and activate WooCommerce. This plugin does not replace the store.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Open plugins', 'pezi-configurator'),
                    'url'   => admin_url('plugins.php'),
                ),
            );
        }
        if (empty($url_info['set'])) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('Configurator URL is missing', 'pezi-configurator'),
                'text'   => __('Set the hosted PEZI studio URL so the iframe and connection tests know where to load.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Set Configurator URL', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-settings') . '#pezi-section-configurator',
                ),
            );
        } elseif (empty($url_info['valid'])) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('Configurator URL is invalid', 'pezi-configurator'),
                'text'   => __('Enter a full http(s) URL, including the host.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Fix URL', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-settings') . '#pezi-section-configurator',
                ),
            );
        } elseif (empty($url_info['https'])) {
            $issues[] = array(
                'level'  => 'warning',
                'title'  => __('Configurator URL is not HTTPS', 'pezi-configurator'),
                'text'   => __('Production stores should load the studio over HTTPS.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Review URL', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-settings') . '#pezi-section-configurator',
                ),
            );
        }
        if (empty($secret['configured'])) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('Shared secret is missing', 'pezi-configurator'),
                'text'   => __('Artwork upload and Add to Cart fail closed until PEZI_PLUGIN_SECRET is set on WordPress and Vercel.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Configure Security', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-settings') . '#pezi-section-security',
                ),
            );
        }
        if (! empty($wc['active']) && ! self::mapping_ok($products)) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('Product mapping needs attention', 'pezi-configurator'),
                'text'   => __('One or more size mappings are missing, unpublished, or point at the wrong parent product.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Review Products', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-products'),
                ),
            );
        }
        if ((int) Pezi_Configurator_Settings::get('s120_simple_confirmed', 0) !== 1) {
            $issues[] = array(
                'level'  => 'warning',
                'title'  => __('120 cm power rule is unconfirmed', 'pezi-configurator'),
                'text'   => __('Mega is mapped as a simple product with no Portable / Plug-in variations. Confirm this with your catalogue. The plugin will not create variations.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Confirm on Products', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-products'),
                ),
            );
        }
        if (! $origin_ok) {
            $issues[] = array(
                'level'  => 'warning',
                'title'  => __('Configurator origin is not in Allowed Origins', 'pezi-configurator'),
                'text'   => __('CORS for PEZI REST routes will reject the studio until its origin is listed.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Edit Allowed Origins', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-settings') . '#pezi-section-advanced',
                ),
            );
        }
        if (empty($rest['ok'])) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('PEZI REST routes are not registered', 'pezi-configurator'),
                'text'   => __('Flush permalinks or reactivate the plugin if /wp-json/pezi/v1/ is missing.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Open Diagnostics', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-diagnostics'),
                ),
            );
        }
        if (! empty($options['hide_native_cart']) && ! self::test_ok($live['checkout'])) {
            $issues[] = array(
                'level'  => 'warning',
                'title'  => __('Native Add to Cart is hidden without a live checkout record', 'pezi-configurator'),
                'text'   => __('Keep the native button visible until a real cart → checkout smoke test has been verified.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Review this setting', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-settings') . '#pezi-section-woocommerce',
                ),
            );
        }
        $conn = $live['configurator_connection'];
        if (is_array($conn) && empty($conn['ok'])) {
            $issues[] = array(
                'level'  => 'error',
                'title'  => __('Configurator connection test failed', 'pezi-configurator'),
                'text'   => isset($conn['message']) ? (string) $conn['message'] : __('The hosted studio did not respond successfully.', 'pezi-configurator'),
                'action' => array(
                    'label' => __('Run Diagnostics', 'pezi-configurator'),
                    'url'   => self::page_url('pezi-configurator-diagnostics'),
                ),
            );
        }
        return $issues;
    }

    private static function overall_health($wc, $url_info, $secret, $products, $rest, $issues)
    {
        if (empty($wc['active'])) {
            return array(
                'code'  => 'wc_missing',
                'label' => __('WooCommerce Missing', 'pezi-configurator'),
                'level' => 'error',
            );
        }
        if (empty($url_info['set']) || empty($secret['configured']) || absint(Pezi_Configurator_Settings::get('product_s25', 0)) < 1) {
            return array(
                'code'  => 'config_required',
                'label' => __('Configuration Required', 'pezi-configurator'),
                'level' => 'warning',
            );
        }
        $has_error = false;
        $has_warn  = false;
        foreach ($issues as $issue) {
            if ($issue['level'] === 'error') {
                $has_error = true;
            }
            if ($issue['level'] === 'warning') {
                $has_warn = true;
            }
        }
        if ($has_error || empty($url_info['valid']) || ! self::mapping_ok($products) || empty($rest['ok'])) {
            return array(
                'code'  => 'integration_error',
                'label' => __('Integration Error', 'pezi-configurator'),
                'level' => 'error',
            );
        }
        if ($has_warn || empty($url_info['https'])) {
            return array(
                'code'  => 'needs_attention',
                'label' => __('Needs Attention', 'pezi-configurator'),
                'level' => 'warning',
            );
        }
        return array(
            'code'  => 'ready',
            'label' => __('Ready', 'pezi-configurator'),
            'level' => 'success',
        );
    }

    private static function checkout_status($health, $live)
    {
        if (self::test_ok($live['checkout']) && self::test_ok($live['add_to_cart'])) {
            return array(
                'code'  => 'verified',
                'label' => __('Verified', 'pezi-configurator'),
                'level' => 'success',
            );
        }
        if ($health['code'] === 'ready' || $health['code'] === 'needs_attention') {
            return array(
                'code'  => 'code_ready',
                'label' => self::test_ok($live['add_to_cart']) || self::test_ok($live['checkout'])
                    ? __('Needs Live Test', 'pezi-configurator')
                    : __('Code Ready', 'pezi-configurator'),
                'level' => 'info',
            );
        }
        if ($health['code'] === 'config_required' || $health['code'] === 'wc_missing') {
            return array(
                'code'  => 'not_configured',
                'label' => __('Not configured', 'pezi-configurator'),
                'level' => 'neutral',
            );
        }
        return array(
            'code'  => 'needs_test',
            'label' => __('Needs testing', 'pezi-configurator'),
            'level' => 'warning',
        );
    }

    public static function test_ok($entry)
    {
        return is_array($entry) && ! empty($entry['ok']) && ! empty($entry['at']);
    }

    public static function page_url($slug)
    {
        return admin_url('admin.php?page=' . $slug);
    }

    public static function test_configurator_connection()
    {
        $url = trim((string) Pezi_Configurator_Settings::get('configurator_url', ''));
        if ($url === '') {
            self::record_safe_test('configurator_connection', false, __('Configurator URL is not set.', 'pezi-configurator'));
            return array('ok' => false, 'message' => __('Configurator URL is not set.', 'pezi-configurator'));
        }
        $info = self::analyze_url($url);
        if (! $info['valid']) {
            self::record_safe_test('configurator_connection', false, __('Configurator URL is invalid.', 'pezi-configurator'));
            return array('ok' => false, 'message' => __('Configurator URL is invalid.', 'pezi-configurator'));
        }
        $response = wp_remote_get(
            $info['open_url'],
            array(
                'timeout'     => 8,
                'redirection' => 3,
                'sslverify'   => true,
                'headers'     => array(
                    'Accept' => 'text/html,application/json;q=0.9,*/*;q=0.8',
                ),
            )
        );
        if (is_wp_error($response)) {
            $msg = $response->get_error_message();
            self::record_safe_test('configurator_connection', false, $msg);
            return array('ok' => false, 'message' => $msg);
        }
        $code = (int) wp_remote_retrieve_response_code($response);
        $ok   = $code >= 200 && $code < 400;
        $msg  = $ok
            ? sprintf(__('Host responded with HTTP %d.', 'pezi-configurator'), $code)
            : sprintf(__('Host responded with HTTP %d.', 'pezi-configurator'), $code);
        self::record_safe_test('configurator_connection', $ok, $msg);
        return array('ok' => $ok, 'message' => $msg, 'code' => $code);
    }

    public static function test_product_mapping()
    {
        $products = self::product_map();
        $ok       = class_exists('WooCommerce') && self::mapping_ok($products);
        $n        = self::mapping_issues_count($products);
        $msg      = $ok
            ? __('Configured products and variations resolved successfully.', 'pezi-configurator')
            : sprintf(
                /* translators: %d: number of mapping problems */
                _n('%d mapping problem found.', '%d mapping problems found.', $n, 'pezi-configurator'),
                $n
            );
        self::record_safe_test('product_mapping', $ok, $msg);
        return array('ok' => $ok, 'message' => $msg);
    }

    public static function test_rest_availability()
    {
        $status = self::rest_status();
        if (empty($status['ok'])) {
            $msg = __('One or more PEZI REST routes are not registered.', 'pezi-configurator');
            self::record_safe_test('rest_availability', false, $msg);
            return array('ok' => false, 'message' => $msg);
        }
        $request  = new WP_REST_Request('GET', '/pezi/v1/session');
        $response = rest_do_request($request);
        if ($response instanceof WP_REST_Response) {
            $data = $response->get_data();
            $code = $response->get_status();
            $ok   = $code < 400 && is_array($data) && ! empty($data['ok']);
            $msg  = $ok
                ? __('Public session route responded successfully. No secret was sent.', 'pezi-configurator')
                : sprintf(__('Session route returned HTTP %d.', 'pezi-configurator'), $code);
            self::record_safe_test('rest_availability', $ok, $msg);
            return array('ok' => $ok, 'message' => $msg);
        }
        $msg = __('Could not execute the session route internally.', 'pezi-configurator');
        self::record_safe_test('rest_availability', false, $msg);
        return array('ok' => false, 'message' => $msg);
    }

    public static function attention_count($snapshot = null)
    {
        if (! is_array($snapshot)) {
            $snapshot = self::snapshot();
        }
        return isset($snapshot['issues']) ? count($snapshot['issues']) : 0;
    }

    public static function system_report($snapshot = null)
    {
        if (! is_array($snapshot)) {
            $snapshot = self::snapshot();
        }
        $lines   = array();
        $lines[] = 'PEZI Configurator system report';
        $lines[] = 'Generated: ' . wp_date('Y-m-d H:i:s');
        $lines[] = 'Plugin version: ' . (defined('PEZI_CONFIGURATOR_VERSION') ? PEZI_CONFIGURATOR_VERSION : '');
        $lines[] = 'WordPress: ' . get_bloginfo('version');
        $lines[] = 'Site URL: ' . home_url('/');
        $lines[] = 'PHP: ' . PHP_VERSION;
        $lines[] = 'WooCommerce: ' . ($snapshot['woocommerce']['active'] ? ('active ' . $snapshot['woocommerce']['version']) : 'missing');
        $lines[] = 'HPOS: ' . ($snapshot['woocommerce']['hpos_known'] ? ($snapshot['woocommerce']['hpos'] ? 'enabled' : 'disabled') : 'unknown');
        $lines[] = 'Configurator host: ' . ($snapshot['url']['host'] ? $snapshot['url']['host'] : 'not set');
        $lines[] = 'Configurator URL valid: ' . (! empty($snapshot['url']['valid']) ? 'yes' : 'no');
        $lines[] = 'Configurator HTTPS: ' . (! empty($snapshot['url']['https']) ? 'yes' : 'no');
        $lines[] = 'Secret: ' . ($snapshot['secret']['configured'] ? ('configured (' . $snapshot['secret']['source'] . ')') : 'missing');
        $lines[] = 'Health: ' . $snapshot['health']['label'];
        $lines[] = 'Checkout: ' . $snapshot['checkout']['label'];
        $lines[] = 'REST: ' . (! empty($snapshot['rest']['ok']) ? 'registered' : 'incomplete');
        foreach ($snapshot['products'] as $row) {
            $lines[] = sprintf(
                'Product %s: #%d %s (%s) portable=%s plug=%s',
                $row['label'],
                $row['product_id'],
                $row['product_name'] ? $row['product_name'] : '-',
                $row['product_status'],
                $row['portable']['status'],
                $row['plug']['status']
            );
        }
        $lines[] = 'Pending artwork: ' . (int) $snapshot['uploads']['pending'];
        $lines[] = 'Order artwork: ' . (int) $snapshot['uploads']['on_order'];
        $lines[] = 'Embed on products: ' . (! empty($snapshot['options']['embed_on_products']) ? 'on' : 'off');
        $lines[] = 'Hide native cart: ' . (! empty($snapshot['options']['hide_native_cart']) ? 'on' : 'off');
        $lines[] = 'This report never includes PEZI_PLUGIN_SECRET, Authorization headers, or artwork file URLs.';
        return implode("\n", $lines);
    }

    public static function checks_grouped($snapshot)
    {
        $wp_ok = true;
        $groups = array(
            'wordpress'    => array(
                'label' => __('WordPress', 'pezi-configurator'),
                'items' => array(
                    self::check_item('success', __('WordPress version', 'pezi-configurator'), get_bloginfo('version')),
                    self::check_item('success', __('PHP version', 'pezi-configurator'), PHP_VERSION),
                    self::check_item('info', __('Site URL', 'pezi-configurator'), home_url('/')),
                    self::check_item(
                        function_exists('rest_get_server') ? 'success' : 'error',
                        __('REST API', 'pezi-configurator'),
                        function_exists('rest_get_server') ? __('Available', 'pezi-configurator') : __('Not available', 'pezi-configurator')
                    ),
                ),
            ),
            'woocommerce'  => array(
                'label' => __('WooCommerce', 'pezi-configurator'),
                'items' => array(),
            ),
            'security'     => array(
                'label' => __('Security', 'pezi-configurator'),
                'items' => array(),
            ),
            'configurator' => array(
                'label' => __('Configurator', 'pezi-configurator'),
                'items' => array(),
            ),
            'products'     => array(
                'label' => __('Products', 'pezi-configurator'),
                'items' => array(),
            ),
            'uploads'      => array(
                'label' => __('Uploads', 'pezi-configurator'),
                'items' => array(),
            ),
            'rest'         => array(
                'label' => __('REST API', 'pezi-configurator'),
                'items' => array(),
            ),
            'orders'       => array(
                'label' => __('Orders', 'pezi-configurator'),
                'items' => array(),
            ),
            'environment'  => array(
                'label' => __('Environment', 'pezi-configurator'),
                'items' => array(),
            ),
        );

        $wc = $snapshot['woocommerce'];
        $groups['woocommerce']['items'][] = self::check_item(
            $wc['active'] ? 'success' : 'error',
            __('WooCommerce plugin', 'pezi-configurator'),
            $wc['active'] ? sprintf(__('Active (%s)', 'pezi-configurator'), $wc['version']) : __('Not active', 'pezi-configurator')
        );
        if ($wc['active']) {
            $groups['woocommerce']['items'][] = self::check_item(
                'info',
                __('HPOS / custom order tables', 'pezi-configurator'),
                $wc['hpos_known']
                    ? ($wc['hpos'] ? __('Enabled (plugin declares compatibility)', 'pezi-configurator') : __('Disabled (plugin still compatible)', 'pezi-configurator'))
                    : __('Status unknown', 'pezi-configurator')
            );
        }

        $secret_level = $snapshot['secret']['configured'] ? 'success' : 'error';
        $source_label = self::secret_source_label($snapshot['secret']['source']);
        $groups['security']['items'][] = self::check_item(
            $secret_level,
            __('Shared secret', 'pezi-configurator'),
            $snapshot['secret']['configured'] ? sprintf(__('Configured (%s)', 'pezi-configurator'), $source_label) : __('Missing — mutations fail closed', 'pezi-configurator')
        );
        $groups['security']['items'][] = self::check_item(
            $snapshot['origin_ok'] ? 'success' : 'warning',
            __('Allowed origins', 'pezi-configurator'),
            $snapshot['origin_ok']
                ? sprintf(__('%d origin(s) listed', 'pezi-configurator'), count($snapshot['origins']))
                : __('Configurator origin is not listed', 'pezi-configurator')
        );

        $url = $snapshot['url'];
        if (! $url['set']) {
            $groups['configurator']['items'][] = self::check_item('error', __('Configurator URL', 'pezi-configurator'), __('Not set', 'pezi-configurator'));
        } elseif (! $url['valid']) {
            $groups['configurator']['items'][] = self::check_item('error', __('Configurator URL', 'pezi-configurator'), __('Invalid', 'pezi-configurator'));
        } elseif (! $url['https']) {
            $groups['configurator']['items'][] = self::check_item('warning', __('Configurator URL', 'pezi-configurator'), __('Valid but not HTTPS', 'pezi-configurator'));
        } else {
            $groups['configurator']['items'][] = self::check_item('success', __('Configurator URL', 'pezi-configurator'), $url['host']);
        }
        $conn = $snapshot['live']['configurator_connection'];
        if (is_array($conn)) {
            $groups['configurator']['items'][] = self::check_item(
                ! empty($conn['ok']) ? 'success' : 'error',
                __('Connection test', 'pezi-configurator'),
                isset($conn['message']) ? $conn['message'] : ''
            );
        } else {
            $groups['configurator']['items'][] = self::check_item('info', __('Connection test', 'pezi-configurator'), __('Not run yet', 'pezi-configurator'));
        }

        foreach ($snapshot['products'] as $row) {
            $level = 'error';
            if ($row['product_status'] === 'valid' || $row['product_status'] === 'warning') {
                $level = $row['needs_variations'] && ($row['portable']['status'] !== 'valid' || $row['plug']['status'] !== 'valid') ? 'error' : 'success';
            }
            if ($row['product_status'] === 'unpublished' || $row['warning']) {
                $level = $level === 'success' ? 'warning' : $level;
            }
            $detail = sprintf('#%d %s', $row['product_id'], $row['product_name'] ? $row['product_name'] : $row['product_status']);
            $groups['products']['items'][] = self::check_item($level, $row['label'], $detail);
        }

        $groups['uploads']['items'][] = self::check_item('info', __('Pending artwork', 'pezi-configurator'), (string) (int) $snapshot['uploads']['pending']);
        $groups['uploads']['items'][] = self::check_item('info', __('Order artwork', 'pezi-configurator'), (string) (int) $snapshot['uploads']['on_order']);
        $groups['uploads']['items'][] = self::check_item('success', __('Public browsing', 'pezi-configurator'), __('Pending files are not publicly listed', 'pezi-configurator'));

        foreach ($snapshot['rest']['routes'] as $route) {
            $groups['rest']['items'][] = self::check_item(
                ! empty($route['found']) ? 'success' : 'error',
                $route['method'] . ' ' . $route['route'],
                $route['found']
                    ? ($route['auth'] === 'public' ? __('Registered · Public session', 'pezi-configurator') : __('Registered · Protected', 'pezi-configurator'))
                    : __('Not registered', 'pezi-configurator')
            );
        }

        $groups['orders']['items'][] = self::check_item(
            'info',
            __('Order metadata', 'pezi-configurator'),
            __('PEZI line-item meta is written at checkout. Artwork attached to orders is never cleaned up by this plugin.', 'pezi-configurator')
        );
        $checkout_live = $snapshot['live']['checkout'];
        $groups['orders']['items'][] = self::check_item(
            self::test_ok($checkout_live) ? 'success' : 'info',
            __('Live checkout record', 'pezi-configurator'),
            self::test_ok($checkout_live) ? __('Verified by a store manager', 'pezi-configurator') : __('Not verified — run a real order on staging', 'pezi-configurator')
        );

        $groups['environment']['items'][] = self::check_item('info', __('Plugin version', 'pezi-configurator'), defined('PEZI_CONFIGURATOR_VERSION') ? PEZI_CONFIGURATOR_VERSION : '');
        $groups['environment']['items'][] = self::check_item(
            ! empty($snapshot['options']['embed_on_products']) ? 'info' : 'success',
            __('Embed on product pages', 'pezi-configurator'),
            ! empty($snapshot['options']['embed_on_products']) ? __('On', 'pezi-configurator') : __('Off (safe default)', 'pezi-configurator')
        );
        $groups['environment']['items'][] = self::check_item(
            ! empty($snapshot['options']['hide_native_cart']) ? 'warning' : 'success',
            __('Hide native Add to Cart', 'pezi-configurator'),
            ! empty($snapshot['options']['hide_native_cart']) ? __('On', 'pezi-configurator') : __('Off (safe default)', 'pezi-configurator')
        );

        unset($wp_ok);
        return $groups;
    }

    public static function secret_source_label($source)
    {
        if ($source === 'wp-config') {
            return __('wp-config.php', 'pezi-configurator');
        }
        if ($source === 'environment') {
            return __('server environment', 'pezi-configurator');
        }
        if ($source === 'settings') {
            return __('WordPress settings', 'pezi-configurator');
        }
        return __('not configured', 'pezi-configurator');
    }

    public static function format_time($timestamp)
    {
        $timestamp = (int) $timestamp;
        if ($timestamp < 1) {
            return __('Never', 'pezi-configurator');
        }
        return wp_date(get_option('date_format') . ' ' . get_option('time_format'), $timestamp);
    }

    public static function check_item($level, $label, $detail)
    {
        return array(
            'level'  => $level,
            'label'  => $label,
            'detail' => $detail,
        );
    }
}

<?php
/**
 * REST endpoints: session, artwork upload, cart add.
 *
 * Mutations are server-to-server only: Authorization Bearer PEZI_PLUGIN_SECRET.
 * The frontend never holds this secret. Missing secret fails closed.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_REST
{
    const NS = 'pezi/v1';

    public static function init()
    {
        add_action('rest_api_init', array(__CLASS__, 'routes'));
        add_filter('rest_pre_serve_request', array(__CLASS__, 'cors'), 15, 4);
    }

    public static function cors($served, $result, $request, $server)
    {
        unset($server, $result);
        $route = $request instanceof WP_REST_Request ? $request->get_route() : '';
        if (strpos($route, '/pezi/v1') !== 0) {
            return $served;
        }
        $origin = esc_url_raw((string) get_http_origin());
        if ($origin && Pezi_Configurator_Settings::origin_allowed($origin)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Authorization, Content-Type');
            header('Access-Control-Max-Age: 600');
        }
        if ('OPTIONS' === $request->get_method()) {
            status_header(204);
            return true;
        }
        return $served;
    }

    public static function routes()
    {
        register_rest_route(
            self::NS,
            '/session',
            array(
                'methods'             => 'GET',
                'callback'            => array(__CLASS__, 'session'),
                'permission_callback' => array(__CLASS__, 'public_ok'),
            )
        );
        register_rest_route(
            self::NS,
            '/artwork',
            array(
                'methods'             => 'POST',
                'callback'            => array(__CLASS__, 'artwork'),
                'permission_callback' => array(__CLASS__, 'authorized'),
            )
        );
        register_rest_route(
            self::NS,
            '/cart/add',
            array(
                'methods'             => 'POST',
                'callback'            => array(__CLASS__, 'cart_add'),
                'permission_callback' => array(__CLASS__, 'authorized'),
            )
        );
        register_rest_route(
            self::NS,
            '/copy',
            array(
                array(
                    'methods'             => 'GET',
                    'callback'            => array(__CLASS__, 'copy_get'),
                    'permission_callback' => array(__CLASS__, 'public_ok'),
                ),
                array(
                    'methods'             => 'POST',
                    'callback'            => array(__CLASS__, 'copy_publish'),
                    'permission_callback' => array(__CLASS__, 'authorized'),
                ),
                array(
                    'methods'             => 'DELETE',
                    'callback'            => array(__CLASS__, 'copy_revert'),
                    'permission_callback' => array(__CLASS__, 'authorized'),
                ),
            )
        );
    }

    public static function public_ok()
    {
        return true;
    }

    /**
     * Production mutations fail closed without PEZI_PLUGIN_SECRET.
     * Anonymous REST nonces cannot bypass the bearer secret.
     * Logged-in shop staff may use a cookie nonce for admin diagnostics only.
     */
    public static function authorized(WP_REST_Request $request)
    {
        $secret = Pezi_Configurator_Settings::plugin_secret();
        if ($secret === '') {
            return new WP_Error(
                'pezi_misconfigured',
                __('PEZI configurator secret is not configured.', 'pezi-configurator'),
                array('status' => 503)
            );
        }

        $auth = (string) $request->get_header('authorization');
        if (preg_match('/Bearer\s+(\S+)/i', $auth, $matches) && hash_equals($secret, $matches[1])) {
            return true;
        }

        if (is_user_logged_in() && self::is_shop_staff()) {
            $nonce = $request->get_header('x-wp-nonce');
            if ($nonce && wp_verify_nonce($nonce, 'wp_rest')) {
                return true;
            }
        }

        return new WP_Error('pezi_forbidden', __('Not authorized.', 'pezi-configurator'), array('status' => 401));
    }

    private static function is_shop_staff()
    {
        return current_user_can('manage_woocommerce') || current_user_can('manage_options');
    }

    public static function session()
    {
        return rest_ensure_response(
            array(
                'ok'      => true,
                'cartUrl' => function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/cart/'),
            )
        );
    }

    public static function artwork(WP_REST_Request $request)
    {
        $limited = self::rate_limit('artwork', 20);
        if (is_wp_error($limited)) {
            return $limited;
        }

        if (empty($_FILES['file']) || ! is_array($_FILES['file'])) {
            return new WP_Error('pezi_missing_file', __('Missing file.', 'pezi-configurator'), array('status' => 400));
        }

        $replace = sanitize_text_field((string) $request->get_param('replace'));
        $result  = Pezi_Configurator_Artwork::handle_upload($_FILES['file'], $replace);
        if (is_wp_error($result)) {
            return $result;
        }
        return rest_ensure_response($result);
    }

    public static function cart_add(WP_REST_Request $request)
    {
        $limited = self::rate_limit('cart', 10);
        if (is_wp_error($limited)) {
            return $limited;
        }

        $payload = $request->get_json_params();
        if (! is_array($payload)) {
            return new WP_Error('pezi_invalid', __('Invalid configuration.', 'pezi-configurator'), array('status' => 400));
        }
        $validated = Pezi_Configurator_Cart::validate_configuration($payload);
        if (is_wp_error($validated)) {
            return $validated;
        }

        $token = Pezi_Configurator_Cart::store_restore_token($validated);
        if (is_wp_error($token)) {
            return $token;
        }

        $restore = add_query_arg('pezi_add', rawurlencode($token), home_url('/'));
        return rest_ensure_response(
            array(
                'ok'         => true,
                'restoreUrl' => $restore,
                'cartUrl'    => function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/cart/'),
                'message'    => __('Configuration saved. Opening your cart…', 'pezi-configurator'),
            )
        );
    }

    public static function copy_get()
    {
        $bundle = Pezi_Configurator_Copy::bundle();
        return rest_ensure_response(
            array(
                'ok'        => true,
                'version'   => $bundle['version'],
                'updatedAt' => $bundle['updated_at'],
                'updatedBy' => $bundle['updated_by'],
                'languages' => $bundle['languages'],
            )
        );
    }

    public static function copy_publish(WP_REST_Request $request)
    {
        $limited = self::rate_limit('copy_publish', 60);
        if (is_wp_error($limited)) {
            return $limited;
        }

        $payload = $request->get_json_params();
        if (! is_array($payload)) {
            return new WP_Error('pezi_copy_invalid', __('Invalid copy payload.', 'pezi-configurator'), array('status' => 400));
        }

        $language = isset($payload['language']) ? (string) $payload['language'] : '';
        $overrides = isset($payload['overrides']) ? $payload['overrides'] : null;
        $expected  = isset($payload['expectedVersion']) ? absint($payload['expectedVersion']) : null;

        if (! is_array($overrides)) {
            return new WP_Error('pezi_copy_invalid', __('Invalid copy payload.', 'pezi-configurator'), array('status' => 400));
        }

        $result = Pezi_Configurator_Copy::publish_language($language, $overrides, $expected);
        if (is_wp_error($result)) {
            return $result;
        }
        return rest_ensure_response($result);
    }

    public static function copy_revert(WP_REST_Request $request)
    {
        $limited = self::rate_limit('copy_revert', 20);
        if (is_wp_error($limited)) {
            return $limited;
        }

        $payload = $request->get_json_params();
        if (! is_array($payload)) {
            $payload = array();
        }

        $language = isset($payload['language']) ? (string) $payload['language'] : null;
        $expected = isset($payload['expectedVersion']) ? absint($payload['expectedVersion']) : null;

        $result = Pezi_Configurator_Copy::revert($language, $expected);
        if (is_wp_error($result)) {
            return $result;
        }
        return rest_ensure_response($result);
    }

    private static function rate_limit($bucket, $max_per_hour)
    {
        $ip  = self::client_ip();
        $key = 'pezi_rl_' . md5($bucket . '|' . $ip);
        $n   = (int) get_transient($key);
        if ($n >= $max_per_hour) {
            return new WP_Error(
                'pezi_rate',
                __('Too many requests. Please try again later.', 'pezi-configurator'),
                array('status' => 429)
            );
        }
        set_transient($key, $n + 1, HOUR_IN_SECONDS);
        return true;
    }

    private static function client_ip()
    {
        $ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '0';
        return $ip !== '' ? $ip : '0';
    }
}

<?php
/**
 * REST endpoints: session, artwork upload, cart add.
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
        unset($server);
        $route = $request instanceof WP_REST_Request ? $request->get_route() : '';
        if (strpos($route, '/pezi/v1') !== 0) {
            return $served;
        }
        $origin = esc_url_raw((string) get_http_origin());
        if ($origin && Pezi_Configurator_Settings::origin_allowed($origin)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
            header('Access-Control-Allow-Headers: Authorization, Content-Type, X-WP-Nonce, Cart-Token, Nonce');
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
    }

    public static function public_ok()
    {
        return true;
    }

    public static function authorized(WP_REST_Request $request)
    {
        $secret = (string) Pezi_Configurator_Settings::get('plugin_secret', '');
        $auth   = (string) $request->get_header('authorization');
        if ($secret !== '') {
            if (preg_match('/Bearer\s+(\S+)/i', $auth, $matches) && hash_equals($secret, $matches[1])) {
                return true;
            }
            $nonce = $request->get_header('x-wp-nonce');
            if ($nonce && wp_verify_nonce($nonce, 'wp_rest')) {
                return true;
            }
            return new WP_Error('pezi_forbidden', __('Not authorized.', 'pezi-configurator'), array('status' => 401));
        }
        return true;
    }

    public static function session()
    {
        return rest_ensure_response(
            array(
                'ok'      => true,
                'nonce'   => wp_create_nonce('wp_rest'),
                'cartUrl' => function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/cart/'),
            )
        );
    }

    public static function artwork(WP_REST_Request $request)
    {
        unset($request);
        if (empty($_FILES['file']) || ! is_array($_FILES['file'])) {
            return new WP_Error('pezi_missing_file', __('Missing file.', 'pezi-configurator'), array('status' => 400));
        }

        $file = $_FILES['file'];
        $name = Pezi_Configurator_Cart::sanitize_filename(isset($file['name']) ? $file['name'] : 'artwork');
        $type = isset($file['type']) ? (string) $file['type'] : '';
        $size = isset($file['size']) ? (int) $file['size'] : 0;

        $check = Pezi_Configurator_Cart::validate_upload($name, $type, $size);
        if (is_wp_error($check)) {
            return $check;
        }

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $overrides = array(
            'test_form'                => false,
            'test_type'                => true,
            'mimes'                    => array(
                'jpg|jpeg' => 'image/jpeg',
                'png'      => 'image/png',
                'pdf'      => 'application/pdf',
            ),
        );
        $sideload = wp_handle_upload($file, $overrides);
        if (isset($sideload['error'])) {
            return new WP_Error('pezi_upload', $sideload['error'], array('status' => 400));
        }

        $attachment = array(
            'post_mime_type' => $sideload['type'],
            'post_title'     => sanitize_text_field(pathinfo($name, PATHINFO_FILENAME)),
            'post_content'   => '',
            'post_status'    => 'private',
        );
        $attach_id = wp_insert_attachment($attachment, $sideload['file']);
        if (is_wp_error($attach_id) || ! $attach_id) {
            return new WP_Error('pezi_upload', __('Could not store the file.', 'pezi-configurator'), array('status' => 500));
        }
        wp_update_attachment_metadata($attach_id, wp_generate_attachment_metadata($attach_id, $sideload['file']));
        update_post_meta($attach_id, '_pezi_artwork', '1');

        return rest_ensure_response(
            array(
                'ok'        => true,
                'reference' => 'pezi-att:' . (int) $attach_id,
                'filename'  => $name,
                'message'   => __('Artwork uploaded.', 'pezi-configurator'),
            )
        );
    }

    public static function cart_add(WP_REST_Request $request)
    {
        $payload = $request->get_json_params();
        if (! is_array($payload)) {
            return new WP_Error('pezi_invalid', __('Invalid configuration.', 'pezi-configurator'), array('status' => 400));
        }
        $validated = Pezi_Configurator_Cart::validate_configuration($payload);
        if (is_wp_error($validated)) {
            return $validated;
        }

        $token = FAKESECRET_g2h3i4j5k6l7m8n9o0p1(24, false, false);
        set_transient('pezi_cfg_' . $token, $validated, 30 * MINUTE_IN_SECONDS);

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
}

<?php
/**
 * Plugin Name: PEZI Lightbox Configurator
 * Plugin URI: https://pezi.fr/
 * Description: Embeds the PEZI 3D lightbox configurator, validates personalisation, stores artwork, and adds items to WooCommerce without losing manufacturing data.
 * Version: 1.1.0
 * Author: PEZI
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * WC requires at least: 8.0
 * WC tested up to: 9.9
 * Requires Plugins: woocommerce
 * Text Domain: pezi-configurator
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

define('PEZI_CONFIGURATOR_VERSION', '1.1.0');
define('PEZI_CONFIGURATOR_FILE', __FILE__);
define('PEZI_CONFIGURATOR_PATH', plugin_dir_path(__FILE__));
define('PEZI_CONFIGURATOR_URL', plugin_dir_url(__FILE__));

require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-settings.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-artwork.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-copy.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-diagnostics.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-admin.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-rest.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-cart.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-embed.php';

add_action(
    'before_woocommerce_init',
    static function () {
        if (class_exists('\Automattic\WooCommerce\Utilities\FeaturesUtil')) {
            \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', PEZI_CONFIGURATOR_FILE, true);
            \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('cart_checkout_blocks', PEZI_CONFIGURATOR_FILE, true);
        }
    }
);

add_action(
    'plugins_loaded',
    static function () {
        load_plugin_textdomain('pezi-configurator');
        Pezi_Configurator_Settings::init();
        Pezi_Configurator_Artwork::init();
        Pezi_Configurator_REST::init();
        Pezi_Configurator_Cart::init();
        Pezi_Configurator_Embed::init();
        Pezi_Configurator_Admin::init();
    }
);

register_activation_hook(
    __FILE__,
    static function () {
        Pezi_Configurator_Settings::install_defaults();
        flush_rewrite_rules();
    }
);

register_deactivation_hook(
    __FILE__,
    static function () {
        wp_clear_scheduled_hook(Pezi_Configurator_Artwork::CRON_HOOK);
        flush_rewrite_rules();
    }
);

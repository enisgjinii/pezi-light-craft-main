<?php
/**
 * WordPress admin: menus, dashboard, settings UI, and safe diagnostic actions.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Admin
{
    const PARENT = 'pezi-configurator';
    const FLASH  = 'pezi_admin_flash_';

    public static function init()
    {
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_enqueue_scripts', array(__CLASS__, 'enqueue'));
        add_action('admin_init', array(__CLASS__, 'redirect_legacy'));
        add_action('admin_notices', array(__CLASS__, 'notices'));
        add_filter('plugin_action_links_' . plugin_basename(PEZI_CONFIGURATOR_FILE), array(__CLASS__, 'plugin_links'));
        add_action('admin_post_pezi_generate_secret', array(__CLASS__, 'handle_generate_secret'));
        add_action('admin_post_pezi_reset_settings', array(__CLASS__, 'handle_reset_settings'));
        add_action('admin_post_pezi_clear_pending', array(__CLASS__, 'handle_clear_pending'));
        add_action('admin_post_pezi_test_connection', array(__CLASS__, 'handle_test_connection'));
        add_action('admin_post_pezi_test_mapping', array(__CLASS__, 'handle_test_mapping'));
        add_action('admin_post_pezi_test_rest', array(__CLASS__, 'handle_test_rest'));
        add_action('admin_post_pezi_refresh_diagnostics', array(__CLASS__, 'handle_refresh_diagnostics'));
        add_action('admin_post_pezi_mark_live', array(__CLASS__, 'handle_mark_live'));
    }

    public static function redirect_legacy()
    {
        global $pagenow;
        if ($pagenow === 'options-general.php' && isset($_GET['page']) && $_GET['page'] === 'pezi-configurator') { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
            wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings'));
            exit;
        }
    }

    public static function menu()
    {
        $cap   = Pezi_Configurator_Settings::capability();
        $title = __('PEZI Configurator', 'pezi-configurator');
        add_menu_page(
            $title,
            $title,
            $cap,
            self::PARENT,
            array(__CLASS__, 'render_dashboard'),
            'dashicons-admin-customizer',
            56
        );
        add_submenu_page(self::PARENT, __('Dashboard', 'pezi-configurator'), __('Dashboard', 'pezi-configurator'), $cap, self::PARENT, array(__CLASS__, 'render_dashboard'));
        add_submenu_page(self::PARENT, __('Configuration', 'pezi-configurator'), __('Configuration', 'pezi-configurator'), $cap, 'pezi-configurator-settings', array(__CLASS__, 'render_settings'));
        add_submenu_page(self::PARENT, __('WooCommerce', 'pezi-configurator'), __('WooCommerce', 'pezi-configurator'), $cap, 'pezi-configurator-woocommerce', array(__CLASS__, 'render_woocommerce'));
        add_submenu_page(self::PARENT, __('Products', 'pezi-configurator'), __('Products', 'pezi-configurator'), $cap, 'pezi-configurator-products', array(__CLASS__, 'render_products'));
        add_submenu_page(self::PARENT, __('Uploads', 'pezi-configurator'), __('Uploads', 'pezi-configurator'), $cap, 'pezi-configurator-uploads', array(__CLASS__, 'render_uploads'));
        add_submenu_page(self::PARENT, __('Diagnostics', 'pezi-configurator'), __('Diagnostics', 'pezi-configurator'), $cap, 'pezi-configurator-diagnostics', array(__CLASS__, 'render_diagnostics'));
        add_submenu_page(self::PARENT, __('Integration', 'pezi-configurator'), __('Integration', 'pezi-configurator'), $cap, 'pezi-configurator-integration', array(__CLASS__, 'render_integration'));
        add_submenu_page(self::PARENT, __('Help', 'pezi-configurator'), __('Help', 'pezi-configurator'), $cap, 'pezi-configurator-help', array(__CLASS__, 'render_help'));
    }

    public static function enqueue($hook)
    {
        if (strpos((string) $hook, 'pezi-configurator') === false) {
            return;
        }
        wp_enqueue_style(
            'pezi-admin',
            PEZI_CONFIGURATOR_URL . 'assets/admin/pezi-admin.css',
            array(),
            PEZI_CONFIGURATOR_VERSION
        );
        wp_enqueue_script(
            'pezi-admin',
            PEZI_CONFIGURATOR_URL . 'assets/admin/pezi-admin.js',
            array(),
            PEZI_CONFIGURATOR_VERSION,
            true
        );
        wp_localize_script(
            'pezi-admin',
            'peziAdmin',
            array(
                'i18n' => array(
                    'copied'       => __('Copied to clipboard.', 'pezi-configurator'),
                    'copyFailed'   => __('Copy failed. Select the text and copy it manually.', 'pezi-configurator'),
                    'unsaved'      => __('You have unsaved changes.', 'pezi-configurator'),
                    'leave'        => __('You have unsaved changes. Leave this page?', 'pezi-configurator'),
                    'confirmReset' => __('This will restore PEZI settings to defaults. Continue?', 'pezi-configurator'),
                    'confirmClear' => __('This will delete pending artwork that is not attached to an order. Continue?', 'pezi-configurator'),
                    'confirmGenerate' => __('This replaces the WordPress settings secret. You must update Vercel immediately. Continue?', 'pezi-configurator'),
                ),
            )
        );
    }

    public static function plugin_links($links)
    {
        if (! is_array($links)) {
            $links = array();
        }
        $extra   = array();
        $extra[] = '<a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-settings')) . '">' . esc_html__('Settings', 'pezi-configurator') . '</a>';
        $extra[] = '<a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-diagnostics')) . '">' . esc_html__('Diagnostics', 'pezi-configurator') . '</a>';
        $url     = untrailingslashit((string) Pezi_Configurator_Settings::get('configurator_url', ''));
        if ($url !== '') {
            $extra[] = '<a href="' . esc_url($url) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Open Configurator', 'pezi-configurator') . '</a>';
        }
        return array_merge($extra, $links);
    }

    public static function notices()
    {
        if (! self::is_pezi_screen()) {
            return;
        }
        settings_errors();
        $flash = self::get_flash();
        if (! $flash) {
            return;
        }
        $type    = isset($flash['type']) ? $flash['type'] : 'info';
        $class   = $type === 'error' ? 'notice-error' : ($type === 'warning' ? 'notice-warning' : 'notice-success');
        $message = isset($flash['message']) ? $flash['message'] : '';
        $secret  = isset($flash['secret']) ? (string) $flash['secret'] : '';
        echo '<div class="notice ' . esc_attr($class) . ' is-dismissible pezi-admin-notice"><p>' . esc_html($message) . '</p>';
        if ($secret !== '') {
            echo '<p><label for="pezi-one-time-secret"><strong>' . esc_html__('Copy this secret now. It will not be shown again.', 'pezi-configurator') . '</strong></label></p>';
            echo '<p><input id="pezi-one-time-secret" class="large-text code" type="text" readonly value="' . esc_attr($secret) . '" /></p>';
            echo '<p class="description">' . esc_html__('Set the same value as PEZI_PLUGIN_SECRET on Vercel. Never use VITE_PEZI_PLUGIN_SECRET.', 'pezi-configurator') . '</p>';
        }
        if (! empty($flash['tech'])) {
            echo '<details><summary>' . esc_html__('View technical details', 'pezi-configurator') . '</summary><pre class="pezi-tech">' . esc_html((string) $flash['tech']) . '</pre></details>';
        }
        echo '</div>';
    }

    public static function render_dashboard()
    {
        if (! self::guard()) {
            return;
        }
        $s = Pezi_Configurator_Diagnostics::snapshot();
        self::wrap_start(__('Dashboard', 'pezi-configurator'));
        echo '<section class="pezi-health pezi-health--' . esc_attr($s['health']['level']) . '" aria-live="polite">';
        echo '<div><p class="pezi-kicker">' . esc_html__('Is PEZI ready to work?', 'pezi-configurator') . '</p>';
        echo '<h2>' . esc_html($s['health']['label']) . '</h2>';
        echo '<p>' . esc_html__('Overall status is calculated from WooCommerce, the configurator URL, the shared secret, product mappings, and REST registration — not from filled-in fields alone.', 'pezi-configurator') . '</p></div>';
        echo '<p class="pezi-health__checkout"><span class="pezi-label">' . esc_html__('Live checkout', 'pezi-configurator') . '</span> ';
        self::badge($s['checkout']['level'], $s['checkout']['label']);
        echo '</p></section>';

        if (! $s['woocommerce']['active'] || ! $s['secret']['configured'] || ! $s['url']['set']) {
            self::render_empty_states($s);
        }

        echo '<div class="pezi-layout"><div class="pezi-main">';
        echo '<div class="pezi-cards">';
        self::status_card_configurator($s);
        self::status_card_woocommerce($s);
        self::status_card_security($s);
        self::status_card_mapping($s);
        self::status_card_checkout($s);
        echo '</div>';

        $cl = $s['checklist'];
        echo '<section class="pezi-card" id="pezi-setup"><h2>' . esc_html__('Setup checklist', 'pezi-configurator') . '</h2>';
        echo '<p class="pezi-progress" aria-live="polite">';
        printf(
            /* translators: 1: completed items, 2: total items */
            esc_html__('%1$d of %2$d complete', 'pezi-configurator'),
            (int) $cl['done'],
            (int) $cl['total']
        );
        echo '</p>';
        echo '<progress class="pezi-progressbar" max="' . (int) $cl['total'] . '" value="' . (int) $cl['done'] . '">' . (int) $cl['done'] . '/' . (int) $cl['total'] . '</progress>';
        echo '<ol class="pezi-checklist">';
        foreach ($cl['items'] as $item) {
            echo '<li class="' . ($item['done'] ? 'is-done' : 'is-open') . '">';
            echo '<span class="pezi-check" aria-hidden="true"></span>';
            echo '<span>' . esc_html($item['label']);
            if (! empty($item['live']) && ! $item['done']) {
                echo ' <em>' . esc_html__('Requires a real store test — not marked automatically.', 'pezi-configurator') . '</em>';
            }
            echo '</span></li>';
        }
        echo '</ol></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Issues requiring attention', 'pezi-configurator') . '</h2>';
        if (empty($s['issues'])) {
            echo '<p>' . esc_html__('No blocking configuration issues were detected. Live Add to Cart and Checkout still need a real order on staging if they are not marked verified.', 'pezi-configurator') . '</p>';
        } else {
            echo '<ul class="pezi-issue-list">';
            foreach ($s['issues'] as $issue) {
                echo '<li class="pezi-issue pezi-issue--' . esc_attr($issue['level']) . '">';
                echo '<strong>' . esc_html($issue['title']) . '</strong>';
                echo '<p>' . esc_html($issue['text']) . '</p>';
                if (! empty($issue['action']['url'])) {
                    echo '<a class="button" href="' . esc_url($issue['action']['url']) . '">' . esc_html($issue['action']['label']) . '</a>';
                }
                echo '</li>';
            }
            echo '</ul>';
        }
        echo '</section></div>';

        echo '<aside class="pezi-aside">';
        echo '<section class="pezi-card"><h2>' . esc_html__('Next action', 'pezi-configurator') . '</h2>';
        if (! empty($s['issues'][0])) {
            echo '<p>' . esc_html($s['issues'][0]['text']) . '</p>';
            if (! empty($s['issues'][0]['action']['url'])) {
                echo '<p><a class="button button-primary" href="' . esc_url($s['issues'][0]['action']['url']) . '">' . esc_html($s['issues'][0]['action']['label']) . '</a></p>';
            }
        } elseif (! Pezi_Configurator_Diagnostics::test_ok($s['live']['checkout'])) {
            echo '<p>' . esc_html__('Configuration looks complete. Run a staging Add to Cart → Checkout test, then record it on Diagnostics.', 'pezi-configurator') . '</p>';
            echo '<p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=pezi-configurator-diagnostics')) . '">' . esc_html__('Open Diagnostics', 'pezi-configurator') . '</a></p>';
        } else {
            echo '<p>' . esc_html__('Store managers can embed the configurator with the shortcode and place live orders.', 'pezi-configurator') . '</p>';
            echo '<p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=pezi-configurator-integration')) . '">' . esc_html__('Embedding', 'pezi-configurator') . '</a></p>';
        }
        echo '</section>';
        echo '<section class="pezi-card"><h2>' . esc_html__('Quick links', 'pezi-configurator') . '</h2><ul class="pezi-links">';
        echo '<li><a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-settings')) . '">' . esc_html__('Configuration', 'pezi-configurator') . '</a></li>';
        echo '<li><a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-products')) . '">' . esc_html__('Product mapping', 'pezi-configurator') . '</a></li>';
        echo '<li><a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-diagnostics')) . '">' . esc_html__('Diagnostics', 'pezi-configurator') . '</a></li>';
        echo '<li><a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-help')) . '">' . esc_html__('Help', 'pezi-configurator') . '</a></li>';
        echo '</ul></section></aside></div>';
        self::wrap_end();
    }

    public static function render_settings()
    {
        if (! self::guard()) {
            return;
        }
        $s       = Pezi_Configurator_Diagnostics::snapshot();
        $o       = $s['options'];
        $source  = $s['secret']['source'];
        $locked  = in_array($source, array('wp-config', 'environment'), true);
        self::wrap_start(__('Configuration', 'pezi-configurator'));
        echo '<form method="post" action="options.php" class="pezi-admin-form" id="pezi-settings-form">';
        settings_fields('pezi_configurator');
        echo '<input type="hidden" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[_pezi_flags]" value="1" />';

        echo '<section class="pezi-card pezi-section" id="pezi-section-general">';
        echo '<h2>' . esc_html__('General', 'pezi-configurator') . '</h2>';
        echo '<p class="pezi-help">' . esc_html__('This plugin does not host the 3D studio. It connects the Vercel-hosted configurator to this WordPress / WooCommerce store.', 'pezi-configurator') . '</p>';
        echo '</section>';

        echo '<section class="pezi-card pezi-section" id="pezi-section-security">';
        echo '<h2>' . esc_html__('Security', 'pezi-configurator');
        self::tooltip('secret', __('Plugin secret', 'pezi-configurator'), __('A server-only password shared between WordPress and the PEZI host. The browser never receives it. Mutating APIs refuse to run until this is set. Prefer define( \'PEZI_PLUGIN_SECRET\', \'…\' ) in wp-config.php.', 'pezi-configurator'));
        echo '</h2>';
        echo '<p class="pezi-help">' . esc_html__('Must match PEZI_PLUGIN_SECRET on Vercel. Never put the secret in a VITE_ variable — those are exposed to the browser.', 'pezi-configurator') . '</p>';
        echo '<div class="pezi-field"><span class="pezi-label">' . esc_html__('Secret source', 'pezi-configurator') . '</span>';
        self::badge($s['secret']['configured'] ? 'success' : 'error', Pezi_Configurator_Diagnostics::secret_source_label($source));
        echo '</div>';
        echo '<div class="pezi-field"><span class="pezi-label">' . esc_html__('Saved secret', 'pezi-configurator') . '</span>';
        echo '<p class="pezi-secret-mask">' . ($s['secret']['configured'] ? esc_html__('Configured · ••••••••', 'pezi-configurator') : esc_html__('Not configured', 'pezi-configurator')) . '</p></div>';
        if ($locked) {
            echo '<div class="notice notice-info inline"><p>' . esc_html__('The active secret comes from wp-config.php or the server environment. The settings field below cannot override it, and its value is never shown here.', 'pezi-configurator') . '</p></div>';
        } else {
            echo '<div class="pezi-field"><label for="pezi-plugin_secret">' . esc_html__('Replace secret', 'pezi-configurator') . '</label>';
            echo '<input id="pezi-plugin_secret" class="regular-text" type="password" autocomplete="new-password" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[plugin_secret]" value="" placeholder="' . esc_attr($s['secret']['configured'] ? __('Leave blank to keep the current secret', 'pezi-configurator') : __('Paste a strong secret', 'pezi-configurator')) . '" />';
            echo '<p class="description">' . esc_html__('Leave blank to keep the existing secret. Enter a new value only when rotating credentials. The previous value is never filled into this field. Use Generate Secure Secret in Advanced / Danger Zone if you need WordPress to create one.', 'pezi-configurator') . '</p></div>';
        }
        echo '</section>';

        echo '<section class="pezi-card pezi-section" id="pezi-section-configurator">';
        echo '<h2>' . esc_html__('Configurator', 'pezi-configurator');
        self::tooltip('cfg-url', __('Configurator URL', 'pezi-configurator'), __('The public HTTPS address of the PEZI studio hosted on Vercel. WordPress loads it in an iframe; it is not bundled inside this plugin.', 'pezi-configurator'));
        echo '</h2>';
        echo '<div class="pezi-field"><label for="pezi-configurator_url">' . esc_html__('Configurator URL', 'pezi-configurator') . '</label>';
        echo '<div class="pezi-input-row">';
        echo '<input id="pezi-configurator_url" class="regular-text code" type="url" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[configurator_url]" value="' . esc_attr((string) $o['configurator_url']) . '" />';
        if (! empty($s['url']['open_url'])) {
            echo '<a class="button" href="' . esc_url($s['url']['open_url']) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Open', 'pezi-configurator') . '</a>';
            echo '<button type="button" class="button pezi-copy" data-pezi-copy="' . esc_attr($s['url']['open_url']) . '">' . esc_html__('Copy', 'pezi-configurator') . '</button>';
        }
        echo '</div>';
        echo '<p class="pezi-status-line">';
        if (! $s['url']['set']) {
            self::badge('error', __('Missing', 'pezi-configurator'));
        } elseif (! $s['url']['valid']) {
            self::badge('error', __('Invalid URL', 'pezi-configurator'));
        } elseif (! $s['url']['https']) {
            self::badge('warning', __('Valid · HTTP — HTTPS recommended', 'pezi-configurator'));
        } else {
            self::badge('success', __('Valid HTTPS', 'pezi-configurator'));
        }
        echo '</p></div></section>';

        echo '<section class="pezi-card pezi-section" id="pezi-section-woocommerce">';
        echo '<h2>' . esc_html__('WooCommerce', 'pezi-configurator');
        self::tooltip('wc-map', __('WooCommerce mapping', 'pezi-configurator'), __('Each PEZI lamp size must point at a real WooCommerce product ID. 25 cm and 35 cm also need Portable and Plug-in variation IDs. Prices always come from WooCommerce, never from the studio.', 'pezi-configurator'));
        echo '</h2>';
        if ($s['woocommerce']['active']) {
            echo '<p>' . esc_html(sprintf(__('WooCommerce %s is active.', 'pezi-configurator'), $s['woocommerce']['version'])) . ' ';
            echo '<a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-woocommerce')) . '">' . esc_html__('Store status', 'pezi-configurator') . '</a> · ';
            echo '<a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-products')) . '">' . esc_html__('Edit product IDs', 'pezi-configurator') . '</a></p>';
        } else {
            echo '<div class="notice notice-error inline"><p>' . esc_html__('WooCommerce is not active. Product mapping cannot be validated until it is installed.', 'pezi-configurator') . '</p></div>';
        }
        echo '<div class="pezi-field"><label>';
        echo '<input type="checkbox" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[hide_native_cart]" value="1" ' . checked(1, (int) $o['hide_native_cart'], false) . ' /> ';
        echo esc_html__('Hide native Add to Cart on mapped product pages', 'pezi-configurator');
        echo '</label> ';
        self::tooltip('native-cart', __('Native Add to Cart', 'pezi-configurator'), __('Removes WooCommerce’s usual Add to Cart button on PEZI products so customers use the configurator instead. Keep this off until a live cart and checkout test succeeds. Turning it on does not change payment gateways.', 'pezi-configurator'));
        echo '<p class="description">' . esc_html__('Visually safer once the iframe flow works. Recommended only after Diagnostics has a verified live checkout record. Does not hide Add to Cart on unrelated products.', 'pezi-configurator') . '</p></div>';
        if (! empty($o['hide_native_cart']) && ! Pezi_Configurator_Diagnostics::test_ok($s['live']['checkout'])) {
            echo '<div class="notice notice-warning inline"><p>' . esc_html__('This is on, but no live checkout verification is recorded yet.', 'pezi-configurator') . '</p></div>';
        }
        echo '</section>';

        echo '<section class="pezi-card pezi-section" id="pezi-section-embedding">';
        echo '<h2>' . esc_html__('Embedding', 'pezi-configurator');
        self::tooltip('iframe', __('Iframe', 'pezi-configurator'), __('The studio loads inside a framed page from the Configurator URL. Three.js is never added to your theme. Use the shortcode, or optionally auto-embed on mapped product pages after the shortcode works.', 'pezi-configurator'));
        echo '</h2>';
        echo '<div class="pezi-field"><label>';
        echo '<input type="checkbox" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[embed_on_products]" value="1" ' . checked(1, (int) $o['embed_on_products'], false) . ' /> ';
        echo esc_html__('Embed the configurator on mapped product pages', 'pezi-configurator');
        echo '</label>';
        echo '<p class="description">' . esc_html__('Off by default. Place [pezi_lightbox_configurator] on a staging page first. Auto-embed only after the iframe loads.', 'pezi-configurator') . '</p></div>';
        echo '<p><a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-integration')) . '">' . esc_html__('Shortcode and flow diagram', 'pezi-configurator') . '</a></p>';
        echo '</section>';

        echo '<section class="pezi-card pezi-section pezi-section--danger" id="pezi-section-advanced">';
        echo '<h2>' . esc_html__('Advanced / Danger Zone', 'pezi-configurator') . '</h2>';
        echo '<p class="pezi-help">' . esc_html__('These controls can break the iframe or REST connection. They never run automatically.', 'pezi-configurator') . '</p>';
        echo '<div class="pezi-field"><label for="pezi-allowed_origins">' . esc_html__('Allowed origins', 'pezi-configurator');
        echo ' ';
        self::tooltip('origin', __('Allowed origin', 'pezi-configurator'), __('The exact website addresses allowed to call PEZI REST routes from a browser. One origin per line, including https:// and the host. Do not use *. Changing this can block Add to Cart from the iframe.', 'pezi-configurator'));
        echo '</label>';
        echo '<textarea id="pezi-allowed_origins" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[allowed_origins]" rows="6" class="large-text code">' . esc_textarea((string) $o['allowed_origins']) . '</textarea>';
        echo '<p class="description">' . esc_html__('One origin per line. CORS applies only to PEZI REST routes, not the whole site.', 'pezi-configurator') . '</p></div>';
        echo '<p class="submit"><button type="submit" class="button button-primary">' . esc_html__('Save changes', 'pezi-configurator') . '</button></p>';
        echo '</form>';

        echo '<div class="pezi-danger-actions">';
        if (! $locked) {
            echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" id="pezi-generate-form" class="pezi-danger-form" data-pezi-confirm="generate">';
            wp_nonce_field('pezi_generate_secret');
            echo '<input type="hidden" name="action" value="pezi_generate_secret" />';
            echo '<h3>' . esc_html__('Generate Secure Secret', 'pezi-configurator') . '</h3>';
            echo '<p>' . esc_html__('Creates a high-entropy secret with WordPress cryptographic functions, saves it, and shows it once. Update Vercel PEZI_PLUGIN_SECRET immediately or Add to Cart will fail.', 'pezi-configurator') . '</p>';
            echo '<p><label><input type="checkbox" name="pezi_generate_confirm" value="1" required /> ' . esc_html__('I will copy the new secret to Vercel and never use VITE_*', 'pezi-configurator') . '</label></p>';
            submit_button(__('Generate Secure Secret', 'pezi-configurator'), 'delete', 'submit', false);
            echo '</form>';
        }
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" class="pezi-danger-form" data-pezi-confirm="reset">';
        wp_nonce_field('pezi_reset_settings');
        echo '<input type="hidden" name="action" value="pezi_reset_settings" />';
        echo '<h3>' . esc_html__('Reset settings', 'pezi-configurator') . '</h3>';
        echo '<p>' . esc_html__('Restores default URLs, origins, and product IDs from this plugin. Does not modify WooCommerce products, orders, or payment settings.', 'pezi-configurator') . '</p>';
        echo '<p><label><input type="checkbox" name="pezi_reset_secret" value="1" /> ' . esc_html__('Also clear the secret stored in WordPress settings (does not change wp-config.php)', 'pezi-configurator') . '</label></p>';
        echo '<p><label for="pezi-reset-confirm">' . esc_html__('Type RESET to confirm', 'pezi-configurator') . '</label> ';
        echo '<input id="pezi-reset-confirm" name="pezi_reset_confirm" type="text" autocomplete="off" /></p>';
        submit_button(__('Reset PEZI settings', 'pezi-configurator'), 'delete', 'submit', false);
        echo '</form>';

        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" class="pezi-danger-form" data-pezi-confirm="clear">';
        wp_nonce_field('pezi_clear_pending');
        echo '<input type="hidden" name="action" value="pezi_clear_pending" />';
        echo '<h3>' . esc_html__('Clear pending artwork', 'pezi-configurator') . '</h3>';
        echo '<p>' . esc_html__('Deletes unused pending uploads that are not attached to an order. Files on orders are never deleted.', 'pezi-configurator') . '</p>';
        echo '<p><label><input type="checkbox" name="pezi_clear_confirm" value="1" required /> ' . esc_html__('I understand this cannot be undone', 'pezi-configurator') . '</label></p>';
        submit_button(__('Delete pending artwork', 'pezi-configurator'), 'delete', 'submit', false);
        echo '</form></div></section>';

        echo '<section class="pezi-card" id="pezi-config-summary"><h2>' . esc_html__('Configuration summary', 'pezi-configurator') . '</h2><ul class="pezi-summary">';
        echo '<li>' . esc_html__('Configurator:', 'pezi-configurator') . ' ' . esc_html($s['url']['host'] ? $s['url']['host'] : __('not set', 'pezi-configurator')) . '</li>';
        echo '<li>' . esc_html__('Secret:', 'pezi-configurator') . ' ' . esc_html($s['secret']['configured'] ? sprintf(__('configured (%s)', 'pezi-configurator'), Pezi_Configurator_Diagnostics::secret_source_label($source)) : __('missing', 'pezi-configurator')) . '</li>';
        echo '<li>' . esc_html__('Allowed origins:', 'pezi-configurator') . ' ' . esc_html((string) count($s['origins'])) . '</li>';
        echo '<li>' . esc_html__('Embed on products:', 'pezi-configurator') . ' ' . esc_html(! empty($o['embed_on_products']) ? __('on', 'pezi-configurator') : __('off', 'pezi-configurator')) . '</li>';
        echo '<li>' . esc_html__('Hide native Add to Cart:', 'pezi-configurator') . ' ' . esc_html(! empty($o['hide_native_cart']) ? __('on', 'pezi-configurator') : __('off', 'pezi-configurator')) . '</li>';
        echo '</ul></section>';

        echo '<div class="pezi-savebar" hidden><p class="pezi-savebar__msg"></p><button type="submit" class="button button-primary" form="pezi-settings-form">' . esc_html__('Save changes', 'pezi-configurator') . '</button></div>';
        self::wrap_end();
    }

    public static function render_woocommerce()
    {
        if (! self::guard()) {
            return;
        }
        $s = Pezi_Configurator_Diagnostics::snapshot();
        self::wrap_start(__('WooCommerce', 'pezi-configurator'));

        echo '<section class="pezi-card"><h2>' . esc_html__('WooCommerce status', 'pezi-configurator') . '</h2>';
        if ($s['woocommerce']['active']) {
            echo '<p>';
            self::badge('success', sprintf(__('Active · %s', 'pezi-configurator'), $s['woocommerce']['version']));
            echo '</p>';
        } else {
            echo '<div class="notice notice-error inline"><p>' . esc_html__('WooCommerce is not installed or not active. PEZI will not add items to a cart until it is.', 'pezi-configurator') . '</p></div>';
        }
        echo '</section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('HPOS', 'pezi-configurator');
        self::tooltip('hpos', __('HPOS', 'pezi-configurator'), __('High-Performance Order Storage is WooCommerce’s newer order database. This plugin declares compatibility and does not require you to turn it on or off.', 'pezi-configurator'));
        echo '</h2>';
        if ($s['woocommerce']['hpos_known']) {
            echo '<p>';
            self::badge('info', $s['woocommerce']['hpos'] ? __('Custom order tables enabled', 'pezi-configurator') : __('Custom order tables disabled', 'pezi-configurator'));
            echo '</p>';
            echo '<p>' . esc_html__('PEZI persisting personalisation uses WooCommerce order item meta, which works with both storage modes.', 'pezi-configurator') . '</p>';
        } else {
            echo '<p>' . esc_html__('HPOS status cannot be read until WooCommerce is active.', 'pezi-configurator') . '</p>';
        }
        echo '</section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Product mapping', 'pezi-configurator') . '</h2>';
        self::render_mapping_table($s['products'], false);
        echo '<p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=pezi-configurator-products')) . '">' . esc_html__('Edit mappings', 'pezi-configurator') . '</a></p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Cart integration', 'pezi-configurator');
        self::tooltip('restore', __('Restore token', 'pezi-configurator'), __('After the studio adds a design, WordPress stores it for 15 minutes behind a one-time link. Opening that link adds the lamps to the customer’s WooCommerce cart. Tokens cannot be reused.', 'pezi-configurator'));
        echo '</h2>';
        echo '<p>' . esc_html__('The studio never writes the cart from the browser with the plugin secret. The PEZI server calls WordPress, WordPress issues a restore link, and the customer’s browser opens that link on this store.', 'pezi-configurator') . '</p>';
        echo '<p>' . esc_html__('Custom configurations do not merge with each other. Each add creates a unique stack.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Checkout', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Live checkout status:', 'pezi-configurator') . ' ';
        self::badge($s['checkout']['level'], $s['checkout']['label']);
        echo '</p><p>' . esc_html__('This plugin does not change payment gateways, coupons, or unrelated checkout fields. Prices come from the mapped WooCommerce products.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Orders', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Personalisation (size, design, power, custom text, artwork name) is stored on each order line so shop managers can read it. Download links for original artwork appear on the order screen for authorized managers only.', 'pezi-configurator') . '</p></section>';
        self::wrap_end();
    }

    public static function render_products()
    {
        if (! self::guard()) {
            return;
        }
        $s = Pezi_Configurator_Diagnostics::snapshot();
        $o = $s['options'];
        self::wrap_start(__('Products', 'pezi-configurator'));
        echo '<p>' . esc_html__('Map each PEZI size to existing WooCommerce products. IDs below are the values currently stored in this site’s settings — this screen does not create products or variations.', 'pezi-configurator') . '</p>';
        echo '<form method="post" action="options.php" class="pezi-admin-form" id="pezi-products-form">';
        settings_fields('pezi_configurator');
        echo '<input type="hidden" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[_pezi_products_flags]" value="1" />';
        echo '<section class="pezi-card"><h2>' . esc_html__('Product mapping', 'pezi-configurator');
        self::tooltip('pid', __('Product ID', 'pezi-configurator'), __('The WooCommerce product number from the product editor URL. Example: Product #11215. Use products that already exist in this store.', 'pezi-configurator'));
        echo ' ';
        self::tooltip('vid', __('Variation ID', 'pezi-configurator'), __('The number of a specific product variation, such as Portable or Plug-in. It must belong to the parent product on the same row.', 'pezi-configurator'));
        echo '</h2>';
        self::render_mapping_table($s['products'], true, $o);
        echo '<p class="submit"><button type="submit" class="button button-primary">' . esc_html__('Save product mapping', 'pezi-configurator') . '</button></p>';
        echo '</section>';
        echo '<section class="pezi-card pezi-notice pezi-notice--warning"><h2>' . esc_html__('120 cm power rule', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('120 cm (Mega) is typically a simple product with no Portable / Plug-in variations. Power is stored on the order as metadata only. This plugin will not create variations or SKUs.', 'pezi-configurator') . '</p>';
        echo '<p><label><input type="checkbox" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[s120_simple_confirmed]" value="1" ' . checked(1, (int) $o['s120_simple_confirmed'], false) . ' /> ';
        echo esc_html__('I confirm 120 cm is sold as a simple product without Portable / Plug-in variations.', 'pezi-configurator') . '</label></p>';
        echo '<p class="submit"><button type="submit" class="button button-primary">' . esc_html__('Save confirmation', 'pezi-configurator') . '</button></p>';
        echo '</section></form>';
        echo '<div class="pezi-savebar" hidden><p class="pezi-savebar__msg"></p><button type="submit" class="button button-primary" form="pezi-products-form">' . esc_html__('Save changes', 'pezi-configurator') . '</button></div>';
        self::wrap_end();
    }

    public static function render_uploads()
    {
        if (! self::guard()) {
            return;
        }
        $s = Pezi_Configurator_Diagnostics::snapshot();
        self::wrap_start(__('Uploads', 'pezi-configurator'));
        echo '<section class="pezi-card"><h2>' . esc_html__('How artwork is stored', 'pezi-configurator');
        self::tooltip('pending', __('Pending artwork', 'pezi-configurator'), __('A file the customer just uploaded, waiting for an order. It is stored privately, is not in the public media library listing, and unused files are deleted automatically after 48 hours.', 'pezi-configurator'));
        echo '</h2>';
        echo '<p>' . esc_html__('When a customer uploads a print file, the PEZI server sends it to WordPress. WordPress checks the real file type (JPG, PNG, or PDF, max 15 MB), stores it as a pending attachment flagged for PEZI, and returns a private reference. The public website cannot browse these files.', 'pezi-configurator') . '</p>';
        echo '<ul class="pezi-summary">';
        echo '<li>' . esc_html__('Pending files stay until checkout, or until unused cleanup after 48 hours.', 'pezi-configurator') . '</li>';
        echo '<li>' . esc_html__('Once attached to an order, artwork is marked private and is never deleted by this plugin’s cleanup.', 'pezi-configurator') . '</li>';
        echo '<li>' . esc_html__('Only shop managers and users who can edit shop orders can download original artwork from the order screen.', 'pezi-configurator') . '</li>';
        echo '</ul></section>';
        echo '<div class="pezi-cards pezi-cards--two">';
        echo '<section class="pezi-stat pezi-card"><p class="pezi-kicker">' . esc_html__('Pending', 'pezi-configurator') . '</p><p class="pezi-stat__n">' . esc_html((string) (int) $s['uploads']['pending']) . '</p><p>' . esc_html__('Awaiting an order, or waiting for automatic cleanup.', 'pezi-configurator') . '</p></section>';
        echo '<section class="pezi-stat pezi-card"><p class="pezi-kicker">' . esc_html__('On orders', 'pezi-configurator') . '</p><p class="pezi-stat__n">' . esc_html((string) (int) $s['uploads']['on_order']) . '</p><p>' . esc_html__('Kept for production. Download from the order editor.', 'pezi-configurator') . '</p></section>';
        echo '</div>';
        echo '<p><a class="button" href="' . esc_url(admin_url('admin.php?page=pezi-configurator-settings')) . '#pezi-section-advanced">' . esc_html__('Clear pending artwork (Danger Zone)', 'pezi-configurator') . '</a></p>';
        self::wrap_end();
    }

    public static function render_diagnostics()
    {
        if (! self::guard()) {
            return;
        }
        $s = Pezi_Configurator_Diagnostics::snapshot();
        Pezi_Configurator_Diagnostics::mark_checked();
        $s['last_check'] = Pezi_Configurator_Diagnostics::last_checked();
        $groups          = Pezi_Configurator_Diagnostics::checks_grouped($s);
        $report          = Pezi_Configurator_Diagnostics::system_report($s);
        self::wrap_start(__('Diagnostics', 'pezi-configurator'));

        echo '<p>' . esc_html__('Last checked:', 'pezi-configurator') . ' <time>' . esc_html(Pezi_Configurator_Diagnostics::format_time($s['last_check'])) . '</time> (' . esc_html(wp_timezone_string()) . ')</p>';
        echo '<p>';
        echo '<a class="button button-primary" href="' . esc_url(wp_nonce_url(admin_url('admin-post.php?action=pezi_refresh_diagnostics'), 'pezi_refresh_diagnostics')) . '">' . esc_html__('Run / Refresh Diagnostics', 'pezi-configurator') . '</a> ';
        echo '<a class="button" href="' . esc_url(wp_nonce_url(admin_url('admin-post.php?action=pezi_test_connection'), 'pezi_test_connection')) . '">' . esc_html__('Test Configurator Connection', 'pezi-configurator') . '</a> ';
        echo '<a class="button" href="' . esc_url(wp_nonce_url(admin_url('admin-post.php?action=pezi_test_mapping'), 'pezi_test_mapping')) . '">' . esc_html__('Test WooCommerce Product Mapping', 'pezi-configurator') . '</a> ';
        echo '<a class="button" href="' . esc_url(wp_nonce_url(admin_url('admin-post.php?action=pezi_test_rest'), 'pezi_test_rest')) . '">' . esc_html__('Test REST Availability', 'pezi-configurator') . '</a>';
        echo '</p>';
        echo '<p class="description">' . esc_html__('These tests are non-destructive. They do not create carts, orders, or uploads.', 'pezi-configurator') . '</p>';

        foreach ($groups as $group) {
            echo '<section class="pezi-card"><h2>' . esc_html($group['label']) . '</h2><ul class="pezi-diag-list">';
            foreach ($group['items'] as $item) {
                echo '<li class="pezi-diag pezi-diag--' . esc_attr($item['level']) . '">';
                self::badge($item['level'], self::level_word($item['level']));
                echo '<span class="pezi-diag__label">' . esc_html($item['label']) . '</span>';
                echo '<span class="pezi-diag__detail">' . esc_html($item['detail']) . '</span></li>';
            }
            echo '</ul></section>';
        }

        echo '<section class="pezi-card"><h2>' . esc_html__('REST route overview', 'pezi-configurator');
        self::tooltip('rest', __('REST API', 'pezi-configurator'), __('Addresses this site exposes for PEZI. The session route is public and only returns whether the store is reachable plus the cart URL. Artwork and Add to Cart require the server secret.', 'pezi-configurator'));
        echo '</h2><table class="pezi-table"><thead><tr>';
        echo '<th>' . esc_html__('Route', 'pezi-configurator') . '</th><th>' . esc_html__('Method', 'pezi-configurator') . '</th><th>' . esc_html__('Status', 'pezi-configurator') . '</th><th>' . esc_html__('Access', 'pezi-configurator') . '</th>';
        echo '</tr></thead><tbody>';
        foreach ($s['rest']['routes'] as $route) {
            echo '<tr><td><code>' . esc_html($route['route']) . '</code></td><td>' . esc_html($route['method']) . '</td><td>';
            self::badge(! empty($route['found']) ? 'success' : 'error', ! empty($route['found']) ? __('Registered', 'pezi-configurator') : __('Missing', 'pezi-configurator'));
            echo '</td><td>' . esc_html($route['auth'] === 'public' ? __('Public session', 'pezi-configurator') : __('Protected', 'pezi-configurator')) . '</td></tr>';
        }
        echo '</tbody></table></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Live integration records', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Add to Cart, Checkout, and artwork download are never marked verified automatically. Record them only after a real staging test.', 'pezi-configurator') . '</p>';
        echo '<table class="pezi-table"><thead><tr><th>' . esc_html__('Test', 'pezi-configurator') . '</th><th>' . esc_html__('Status', 'pezi-configurator') . '</th><th>' . esc_html__('When', 'pezi-configurator') . '</th><th>' . esc_html__('Action', 'pezi-configurator') . '</th></tr></thead><tbody>';
        $live_rows = array(
            'add_to_cart'      => __('Live Add to Cart', 'pezi-configurator'),
            'checkout'         => __('Live Checkout', 'pezi-configurator'),
            'artwork_download' => __('Live artwork download (shop manager)', 'pezi-configurator'),
        );
        foreach ($live_rows as $key => $label) {
            $entry = $s['live'][$key];
            $ok    = Pezi_Configurator_Diagnostics::test_ok($entry);
            echo '<tr><td>' . esc_html($label) . '</td><td>';
            self::badge($ok ? 'success' : 'info', $ok ? __('Verified', 'pezi-configurator') : __('Not recorded', 'pezi-configurator'));
            echo '</td><td>' . esc_html($ok ? Pezi_Configurator_Diagnostics::format_time($entry['at']) : '—') . '</td><td>';
            echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" class="pezi-inline-form">';
            wp_nonce_field('pezi_mark_live');
            echo '<input type="hidden" name="action" value="pezi_mark_live" />';
            echo '<input type="hidden" name="pezi_test" value="' . esc_attr($key) . '" />';
            if ($ok) {
                echo '<input type="hidden" name="pezi_clear" value="1" />';
                submit_button(__('Clear record', 'pezi-configurator'), 'secondary small', 'submit', false);
            } else {
                submit_button(__('Mark as verified', 'pezi-configurator'), 'secondary small', 'submit', false);
            }
            echo '</form></td></tr>';
        }
        echo '</tbody></table></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Debug information', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Sanitized for sharing with a developer. Never includes the plugin secret, Authorization headers, or artwork file URLs.', 'pezi-configurator') . '</p>';
        echo '<pre class="pezi-report" id="pezi-system-report">' . esc_html($report) . '</pre>';
        echo '<p><button type="button" class="button pezi-copy" data-pezi-copy-target="pezi-system-report">' . esc_html__('Copy system report', 'pezi-configurator') . '</button></p>';
        echo '<p class="pezi-sr-status" aria-live="polite"></p>';
        echo '</section>';
        self::wrap_end();
    }

    public static function render_integration()
    {
        if (! self::guard()) {
            return;
        }
        $s         = Pezi_Configurator_Diagnostics::snapshot();
        $shortcode = '[pezi_lightbox_configurator]';
        self::wrap_start(__('Integration', 'pezi-configurator'));
        echo '<section class="pezi-card"><h2>' . esc_html__('How an order travels', 'pezi-configurator') . '</h2>';
        echo '<ol class="pezi-flow">';
        $steps = array(
            __('PEZI Configurator (hosted on Vercel)', 'pezi-configurator'),
            __('Vercel server (holds PEZI_PLUGIN_SECRET)', 'pezi-configurator'),
            __('Secure request to WordPress PEZI REST API', 'pezi-configurator'),
            __('WooCommerce cart restore', 'pezi-configurator'),
            __('Checkout', 'pezi-configurator'),
            __('Order with personalisation + artwork', 'pezi-configurator'),
        );
        foreach ($steps as $step) {
            echo '<li>' . esc_html($step) . '</li>';
        }
        echo '</ol></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Shortcode', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Place this on any page or product. Optional height: [pezi_lightbox_configurator height="860"].', 'pezi-configurator') . '</p>';
        echo '<p><code id="pezi-shortcode-value">' . esc_html($shortcode) . '</code> ';
        echo '<button type="button" class="button pezi-copy" data-pezi-copy="' . esc_attr($shortcode) . '">' . esc_html__('Copy Shortcode', 'pezi-configurator') . '</button></p>';
        echo '<p class="description">' . esc_html__('Keep Embed on mapped product pages off until this iframe loads on staging.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Current embed state', 'pezi-configurator') . '</h2><ul class="pezi-summary">';
        echo '<li>' . esc_html__('Configurator URL:', 'pezi-configurator') . ' ' . esc_html($s['url']['raw'] ? $s['url']['raw'] : __('not set', 'pezi-configurator')) . '</li>';
        echo '<li>' . esc_html__('Auto-embed on mapped products:', 'pezi-configurator') . ' ' . esc_html(! empty($s['options']['embed_on_products']) ? __('on', 'pezi-configurator') : __('off', 'pezi-configurator')) . '</li>';
        echo '<li>' . esc_html__('Hide native Add to Cart:', 'pezi-configurator') . ' ' . esc_html(! empty($s['options']['hide_native_cart']) ? __('on', 'pezi-configurator') : __('off', 'pezi-configurator')) . '</li>';
        echo '</ul></section>';
        self::wrap_end();
    }

    public static function render_help()
    {
        if (! self::guard()) {
            return;
        }
        self::wrap_start(__('Help', 'pezi-configurator'));
        echo '<section class="pezi-card"><h2>' . esc_html__('Quick start', 'pezi-configurator') . '</h2><ol class="pezi-help-steps">';
        $steps = array(
            __('Copy this plugin folder into wp-content/plugins/pezi-configurator/ and activate it on staging first.', 'pezi-configurator'),
            __('Confirm WooCommerce is active. Open PEZI Configurator → Dashboard.', 'pezi-configurator'),
            __('Set the Configurator URL to the deployed studio (HTTPS).', 'pezi-configurator'),
            __('Set PEZI_PLUGIN_SECRET in wp-config.php (preferred) or generate a secret here. Set the same server env var on Vercel. Never VITE_PEZI_PLUGIN_SECRET.', 'pezi-configurator'),
            __('Check 25 / 35 / 120 cm product IDs on the Products page. Confirm the 120 cm power rule if Mega has no variations.', 'pezi-configurator'),
            __('Add [pezi_lightbox_configurator] on a staging page. Keep auto-embed off until the iframe loads.', 'pezi-configurator'),
            __('Complete a real Add to Cart and confirm lamps, text, and artwork appear in the WooCommerce cart.', 'pezi-configurator'),
            __('Complete checkout on staging and confirm the order shows the same personalisation. Record the tests on Diagnostics.', 'pezi-configurator'),
            __('Only then enable auto-embed, and hide native Add to Cart last.', 'pezi-configurator'),
        );
        foreach ($steps as $step) {
            echo '<li>' . esc_html($step) . '</li>';
        }
        echo '</ol></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('How integration works', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Customers design lamps in the hosted studio. The PEZI server (not the browser) calls this site to store artwork and prepare the cart. WordPress returns a one-time link that adds the configuration to WooCommerce. Checkout and payment stay in WooCommerce.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Common setup issues', 'pezi-configurator') . '</h2><ul>';
        echo '<li>' . esc_html__('Add to Cart fails: secret missing or different between WordPress and Vercel, or the studio origin is not in Allowed Origins.', 'pezi-configurator') . '</li>';
        echo '<li>' . esc_html__('Iframe blank: Configurator URL wrong, or the studio blocks embedding.', 'pezi-configurator') . '</li>';
        echo '<li>' . esc_html__('Wrong product in cart: variation ID belongs to another parent — see Products status.', 'pezi-configurator') . '</li>';
        echo '<li>' . esc_html__('120 cm ignores Portable / Plug-in: expected for a simple Mega product until your catalogue says otherwise.', 'pezi-configurator') . '</li>';
        echo '</ul></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('WooCommerce setup', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Leave payment gateways, shipping, and unrelated products untouched. Map PEZI sizes to existing products only. Permalinks should remain pretty permalinks so /wp-json/ works.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Vercel setup', 'pezi-configurator') . '</h2>';
        echo '<p><strong>' . esc_html__('PEZI_PLUGIN_SECRET on Vercel must match WordPress.', 'pezi-configurator') . '</strong> ';
        echo esc_html__('Add it as a server environment variable. Never name it VITE_PEZI_PLUGIN_SECRET — Vite inlines VITE_ values into public JavaScript.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Security', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('The secret never ships to the configurator frontend. Artwork downloads stay behind shop-manager capabilities. CORS is limited to listed origins on PEZI routes only.', 'pezi-configurator') . '</p></section>';

        echo '<section class="pezi-card"><h2>' . esc_html__('Troubleshooting', 'pezi-configurator') . '</h2>';
        echo '<p>' . esc_html__('Use Diagnostics first. If REST routes are missing, visit Settings → Permalinks and save (no need to change them). If mappings look valid here but cart add fails, the live secret on Vercel is the usual cause.', 'pezi-configurator') . '</p></section>';
        self::wrap_end();
    }

    public static function handle_generate_secret()
    {
        self::require_post('pezi_generate_secret');
        $source = Pezi_Configurator_Settings::secret_source();
        if (in_array($source, array('wp-config', 'environment'), true)) {
            self::set_flash('error', __('A secret is already defined in wp-config.php or the server environment. Remove that definition before generating a settings secret.', 'pezi-configurator'));
            wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings'));
            exit;
        }
        $typed = isset($_POST['pezi_generate_confirm']) ? sanitize_text_field(wp_unslash($_POST['pezi_generate_confirm'])) : '';
        if ($typed !== '1') {
            self::set_flash('error', __('Secret was not generated. Confirmation is required.', 'pezi-configurator'));
            wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-advanced'));
            exit;
        }
        try {
            $secret = rtrim(strtr(base64_encode(random_bytes(48)), '+/', '-_'), '=');
        } catch (Exception $e) {
            $secret = wp_generate_password(64, true, true);
        }
        $options                  = wp_parse_args((array) get_option(Pezi_Configurator_Settings::OPTION, array()), Pezi_Configurator_Settings::defaults());
        $options['plugin_secret'] = $secret;
        update_option(Pezi_Configurator_Settings::OPTION, $options);
        self::set_flash(
            'success',
            __('A new secret was saved in WordPress settings. Copy it now into Vercel as PEZI_PLUGIN_SECRET (never VITE_*).', 'pezi-configurator'),
            '',
            $secret
        );
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-security'));
        exit;
    }

    public static function handle_reset_settings()
    {
        self::require_post('pezi_reset_settings');
        $typed = isset($_POST['pezi_reset_confirm']) ? sanitize_text_field(wp_unslash($_POST['pezi_reset_confirm'])) : '';
        if ($typed !== 'RESET') {
            self::set_flash('error', __('Settings were not reset. Type RESET to confirm.', 'pezi-configurator'));
            wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-advanced'));
            exit;
        }
        $defaults = Pezi_Configurator_Settings::defaults();
        if (empty($_POST['pezi_reset_secret'])) { // phpcs:ignore WordPress.Security.NonceVerification.Missing
            $existing                   = (array) get_option(Pezi_Configurator_Settings::OPTION, array());
            $defaults['plugin_secret']  = isset($existing['plugin_secret']) ? (string) $existing['plugin_secret'] : '';
        }
        update_option(Pezi_Configurator_Settings::OPTION, $defaults);
        self::set_flash('warning', __('PEZI settings were restored to defaults. WooCommerce products and orders were not changed.', 'pezi-configurator'));
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings'));
        exit;
    }

    public static function handle_clear_pending()
    {
        self::require_post('pezi_clear_pending');
        if (empty($_POST['pezi_clear_confirm'])) { // phpcs:ignore WordPress.Security.NonceVerification.Missing
            self::set_flash('error', __('Pending artwork was not deleted. Confirmation is required.', 'pezi-configurator'));
            wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-advanced'));
            exit;
        }
        $n = Pezi_Configurator_Artwork::clear_pending();
        self::set_flash(
            'success',
            sprintf(
                /* translators: %d: deleted file count */
                _n('Deleted %d pending artwork file.', 'Deleted %d pending artwork files.', $n, 'pezi-configurator'),
                $n
            )
        );
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-uploads'));
        exit;
    }

    public static function handle_test_connection()
    {
        self::require_get_or_post('pezi_test_connection');
        $result = Pezi_Configurator_Diagnostics::test_configurator_connection();
        self::set_flash(
            ! empty($result['ok']) ? 'success' : 'error',
            ! empty($result['ok']) ? __('Configurator connection test succeeded.', 'pezi-configurator') : __('Configurator connection test failed.', 'pezi-configurator'),
            isset($result['message']) ? $result['message'] : ''
        );
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-diagnostics'));
        exit;
    }

    public static function handle_test_mapping()
    {
        self::require_get_or_post('pezi_test_mapping');
        $result = Pezi_Configurator_Diagnostics::test_product_mapping();
        self::set_flash(
            ! empty($result['ok']) ? 'success' : 'error',
            $result['message']
        );
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-diagnostics'));
        exit;
    }

    public static function handle_test_rest()
    {
        self::require_get_or_post('pezi_test_rest');
        $result = Pezi_Configurator_Diagnostics::test_rest_availability();
        self::set_flash(
            ! empty($result['ok']) ? 'success' : 'error',
            $result['message']
        );
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-diagnostics'));
        exit;
    }

    public static function handle_refresh_diagnostics()
    {
        self::require_get_or_post('pezi_refresh_diagnostics');
        Pezi_Configurator_Diagnostics::mark_checked();
        Pezi_Configurator_Diagnostics::test_product_mapping();
        Pezi_Configurator_Diagnostics::test_rest_availability();
        self::set_flash('success', __('Diagnostics refreshed. Live checkout was not marked verified.', 'pezi-configurator'));
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-diagnostics'));
        exit;
    }

    public static function handle_mark_live()
    {
        self::require_post('pezi_mark_live');
        $key = isset($_POST['pezi_test']) ? sanitize_key(wp_unslash($_POST['pezi_test'])) : '';
        if (! empty($_POST['pezi_clear'])) { // phpcs:ignore WordPress.Security.NonceVerification.Missing
            Pezi_Configurator_Diagnostics::clear_live_verification($key);
            self::set_flash('warning', __('Live test record cleared. Checkout is no longer marked verified.', 'pezi-configurator'));
        } else {
            Pezi_Configurator_Diagnostics::record_live_verification($key);
            self::set_flash('success', __('Live test recorded. This only stores your confirmation — it does not prove production traffic.', 'pezi-configurator'));
        }
        wp_safe_redirect(admin_url('admin.php?page=pezi-configurator-diagnostics'));
        exit;
    }

    private static function render_mapping_table($products, $editable, $options = array())
    {
        echo '<div class="pezi-table-wrap"><table class="pezi-table"><thead><tr>';
        echo '<th>' . esc_html__('PEZI size', 'pezi-configurator') . '</th>';
        echo '<th>' . esc_html__('WooCommerce product', 'pezi-configurator') . '</th>';
        echo '<th>' . esc_html__('Portable', 'pezi-configurator') . '</th>';
        echo '<th>' . esc_html__('Plug-in', 'pezi-configurator') . '</th>';
        echo '<th>' . esc_html__('Status', 'pezi-configurator') . '</th>';
        echo '</tr></thead><tbody>';
        foreach ($products as $row) {
            echo '<tr>';
            echo '<th scope="row">' . esc_html($row['label']) . '</th>';
            echo '<td>';
            if ($editable) {
                $key = 'product_' . $row['size'];
                echo '<label class="screen-reader-text" for="pezi-' . esc_attr($key) . '">' . esc_html(sprintf(__('Product ID (%s)', 'pezi-configurator'), $row['label'])) . '</label>';
                echo '<input id="pezi-' . esc_attr($key) . '" class="small-text" type="number" min="0" step="1" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[' . esc_attr($key) . ']" value="' . esc_attr((string) (int) $options[$key]) . '" /> ';
            }
            echo esc_html(self::product_line($row));
            if ($row['product_ok']) {
                if (! empty($row['view_url'])) {
                    echo '<br /><a href="' . esc_url($row['view_url']) . '">' . esc_html__('View Product', 'pezi-configurator') . '</a>';
                }
                if (! empty($row['edit_url'])) {
                    echo ' · <a href="' . esc_url($row['edit_url']) . '">' . esc_html__('Edit Product', 'pezi-configurator') . '</a>';
                }
            }
            echo '</td>';
            echo '<td>' . self::variation_cell($row, 'portable', $editable, $options) . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
            echo '<td>' . self::variation_cell($row, 'plug', $editable, $options) . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
            echo '<td>';
            self::badge_for_product($row);
            if ($row['warning']) {
                echo '<p class="description">' . esc_html($row['warning']) . '</p>';
            }
            echo '</td></tr>';
        }
        echo '</tbody></table></div>';
    }

    private static function product_line($row)
    {
        if (! $row['product_id']) {
            return __('No product ID', 'pezi-configurator');
        }
        $name = $row['product_name'] ? $row['product_name'] : __('Unknown product', 'pezi-configurator');
        return sprintf('%s / Product #%d / %s', $row['label'], (int) $row['product_id'], $name);
    }

    private static function variation_cell($row, $which, $editable, $options)
    {
        $data = $row[$which];
        $key  = ($which === 'portable' ? 'var_' . $row['size'] . '_battery' : 'var_' . $row['size'] . '_plug');
        $html = '';
        if ($editable) {
            $html .= '<label class="screen-reader-text" for="pezi-' . esc_attr($key) . '">' . esc_html($key) . '</label>';
            $html .= '<input id="pezi-' . esc_attr($key) . '" class="small-text" type="number" min="0" step="1" name="' . esc_attr(Pezi_Configurator_Settings::OPTION) . '[' . esc_attr($key) . ']" value="' . esc_attr((string) (int) $options[$key]) . '" /> ';
        }
        $html .= esc_html($data['id'] ? ('#' . (int) $data['id']) : __('none', 'pezi-configurator'));
        $html .= ' ';
        $html .= self::status_badge_html($data['status'], $row['needs_variations']);
        return $html;
    }

    private static function badge_for_product($row)
    {
        $map = array(
            'valid'       => array('success', __('Valid', 'pezi-configurator')),
            'warning'     => array('warning', __('Valid', 'pezi-configurator')),
            'unpublished' => array('warning', __('Unpublished', 'pezi-configurator')),
            'missing'     => array('error', __('Missing', 'pezi-configurator')),
            'unknown'     => array('info', __('Unknown', 'pezi-configurator')),
        );
        $meta = isset($map[$row['product_status']]) ? $map[$row['product_status']] : array('neutral', $row['product_status']);
        if ($row['needs_variations'] && ($row['portable']['status'] === 'wrong_parent' || $row['plug']['status'] === 'wrong_parent')) {
            self::badge('error', __('Wrong parent', 'pezi-configurator'));
            return;
        }
        self::badge($meta[0], $meta[1]);
    }

    private static function status_badge_html($status, $required)
    {
        $labels = array(
            'valid'        => array('success', __('Valid', 'pezi-configurator')),
            'missing'      => array('error', __('Missing', 'pezi-configurator')),
            'wrong_parent' => array('error', __('Wrong parent', 'pezi-configurator')),
            'unpublished'  => array('warning', __('Unpublished', 'pezi-configurator')),
            'none'         => array($required ? 'error' : 'info', $required ? __('Missing', 'pezi-configurator') : __('None (simple OK)', 'pezi-configurator')),
            'unknown'      => array('info', __('Unknown', 'pezi-configurator')),
        );
        $meta = isset($labels[$status]) ? $labels[$status] : array('neutral', $status);
        return '<span class="pezi-badge pezi-badge--' . esc_attr($meta[0]) . '">' . esc_html($meta[1]) . '</span>';
    }

    private static function status_card_configurator($s)
    {
        echo '<section class="pezi-card pezi-stat"><h2>' . esc_html__('Configurator', 'pezi-configurator') . '</h2>';
        if (! $s['url']['set']) {
            self::badge('error', __('Missing', 'pezi-configurator'));
        } elseif (! $s['url']['valid']) {
            self::badge('error', __('Invalid', 'pezi-configurator'));
        } elseif (! $s['url']['https']) {
            self::badge('warning', __('Connected without HTTPS', 'pezi-configurator'));
        } else {
            self::badge('success', __('URL valid', 'pezi-configurator'));
        }
        echo '<p>' . esc_html($s['url']['host'] ? $s['url']['host'] : __('No host configured', 'pezi-configurator')) . '</p></section>';
    }

    private static function status_card_woocommerce($s)
    {
        echo '<section class="pezi-card pezi-stat"><h2>' . esc_html__('WooCommerce', 'pezi-configurator') . '</h2>';
        if ($s['woocommerce']['active']) {
            self::badge('success', sprintf(__('Active · %s', 'pezi-configurator'), $s['woocommerce']['version']));
            echo '<p>' . esc_html($s['woocommerce']['hpos'] ? __('HPOS enabled', 'pezi-configurator') : __('HPOS off or unknown', 'pezi-configurator')) . '</p>';
        } else {
            self::badge('error', __('Missing', 'pezi-configurator'));
            echo '<p>' . esc_html__('Install WooCommerce to continue.', 'pezi-configurator') . '</p>';
        }
        echo '</section>';
    }

    private static function status_card_security($s)
    {
        echo '<section class="pezi-card pezi-stat"><h2>' . esc_html__('Secure API', 'pezi-configurator') . '</h2>';
        if ($s['secret']['configured']) {
            self::badge('success', __('Configured', 'pezi-configurator'));
            echo '<p>' . esc_html(sprintf(__('Source: %s', 'pezi-configurator'), Pezi_Configurator_Diagnostics::secret_source_label($s['secret']['source']))) . '</p>';
        } else {
            self::badge('error', __('Not configured', 'pezi-configurator'));
            echo '<p><a href="' . esc_url(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-security')) . '">' . esc_html__('Configure Security', 'pezi-configurator') . '</a></p>';
        }
        echo '</section>';
    }

    private static function status_card_mapping($s)
    {
        echo '<section class="pezi-card pezi-stat"><h2>' . esc_html__('Product mapping', 'pezi-configurator') . '</h2>';
        $bits = array();
        foreach ($s['products'] as $row) {
            $bits[] = $row['label'] . ' · #' . (int) $row['product_id'];
        }
        if (Pezi_Configurator_Diagnostics::mapping_ok($s['products'])) {
            self::badge('success', __('Sizes resolve', 'pezi-configurator'));
        } else {
            self::badge('error', __('Needs mapping', 'pezi-configurator'));
        }
        echo '<p>' . esc_html(implode(' · ', $bits)) . '</p>';
        if ((int) Pezi_Configurator_Settings::get('s120_simple_confirmed', 0) !== 1) {
            echo '<p class="description">' . esc_html__('120 cm needs power-rule confirmation.', 'pezi-configurator') . '</p>';
        }
        echo '</section>';
    }

    private static function status_card_checkout($s)
    {
        echo '<section class="pezi-card pezi-stat"><h2>' . esc_html__('Checkout integration', 'pezi-configurator') . '</h2>';
        self::badge($s['checkout']['level'], $s['checkout']['label']);
        echo '<p>' . esc_html__('Verified only after an explicit live test record — never inferred from settings.', 'pezi-configurator') . '</p></section>';
    }

    private static function render_empty_states($s)
    {
        echo '<div class="pezi-empty-stack">';
        if (! $s['woocommerce']['active']) {
            echo '<section class="pezi-card pezi-empty"><h2>' . esc_html__('WooCommerce missing', 'pezi-configurator') . '</h2>';
            echo '<p>' . esc_html__('Activate WooCommerce before mapping products or testing checkout.', 'pezi-configurator') . '</p>';
            echo '<p><a class="button button-primary" href="' . esc_url(admin_url('plugins.php')) . '">' . esc_html__('Open plugins', 'pezi-configurator') . '</a></p></section>';
        }
        if (! $s['secret']['configured']) {
            echo '<section class="pezi-card pezi-empty"><h2>' . esc_html__('Shared secret missing', 'pezi-configurator') . '</h2>';
            echo '<p>' . esc_html__('Artwork upload and Add to Cart will fail until a secret exists on WordPress and Vercel.', 'pezi-configurator') . '</p>';
            echo '<p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-security')) . '">' . esc_html__('Configure Security', 'pezi-configurator') . '</a></p></section>';
        }
        if (! $s['url']['set']) {
            echo '<section class="pezi-card pezi-empty"><h2>' . esc_html__('Configurator URL missing', 'pezi-configurator') . '</h2>';
            echo '<p>' . esc_html__('Set the hosted studio address so customers (and connection tests) have somewhere to load.', 'pezi-configurator') . '</p>';
            echo '<p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=pezi-configurator-settings#pezi-section-configurator')) . '">' . esc_html__('Set Configurator URL', 'pezi-configurator') . '</a></p></section>';
        }
        echo '</div>';
    }

    private static function wrap_start($page)
    {
        echo '<div class="wrap pezi-admin">';
        echo '<header class="pezi-hero">';
        echo '<p class="pezi-kicker">' . esc_html($page) . '</p>';
        echo '<h1>' . esc_html__('PEZI Configurator', 'pezi-configurator') . '</h1>';
        echo '<p class="pezi-tagline">' . esc_html__('3D Lightbox → WordPress → WooCommerce', 'pezi-configurator') . '</p>';
        echo '<p>' . esc_html__('This plugin connects the externally hosted PEZI configurator to WooCommerce. It does not replace the theme, payment gateways, or unrelated products.', 'pezi-configurator') . '</p>';
        echo '</header>';
    }

    private static function wrap_end()
    {
        echo '</div>';
    }

    private static function tooltip($id, $label, $text)
    {
        $tip_id = 'pezi-tip-' . sanitize_html_class($id);
        echo '<span class="pezi-tooltip">';
        echo '<button type="button" class="pezi-tooltip__toggle" aria-expanded="false" aria-describedby="' . esc_attr($tip_id) . '">';
        echo '<span class="dashicons dashicons-editor-help" aria-hidden="true"></span>';
        echo '<span class="screen-reader-text">' . esc_html(sprintf(__('About %s', 'pezi-configurator'), $label)) . '</span>';
        echo '</button>';
        echo '<span id="' . esc_attr($tip_id) . '" class="pezi-tooltip__panel" role="tooltip">' . esc_html($text) . '</span>';
        echo '</span>';
    }

    private static function badge($level, $label)
    {
        echo '<span class="pezi-badge pezi-badge--' . esc_attr($level) . '">' . esc_html($label) . '</span>';
    }

    private static function level_word($level)
    {
        $map = array(
            'success' => __('Success', 'pezi-configurator'),
            'warning' => __('Warning', 'pezi-configurator'),
            'error'   => __('Error', 'pezi-configurator'),
            'info'    => __('Info', 'pezi-configurator'),
            'neutral' => __('Info', 'pezi-configurator'),
        );
        return isset($map[$level]) ? $map[$level] : $level;
    }

    private static function guard()
    {
        if (! Pezi_Configurator_Settings::user_can_manage()) {
            wp_die(esc_html__('You do not have permission to manage PEZI Configurator.', 'pezi-configurator'));
            return false;
        }
        return true;
    }

    private static function is_pezi_screen()
    {
        if (! function_exists('get_current_screen')) {
            return false;
        }
        $screen = get_current_screen();
        if (! $screen || empty($screen->id)) {
            return false;
        }
        return strpos($screen->id, 'pezi-configurator') !== false;
    }

    private static function require_post($nonce_action)
    {
        if (! Pezi_Configurator_Settings::user_can_manage()) {
            wp_die(esc_html__('Not authorized.', 'pezi-configurator'), '', array('response' => 403));
        }
        check_admin_referer($nonce_action);
    }

    private static function require_get_or_post($nonce_action)
    {
        if (! Pezi_Configurator_Settings::user_can_manage()) {
            wp_die(esc_html__('Not authorized.', 'pezi-configurator'), '', array('response' => 403));
        }
        check_admin_referer($nonce_action);
    }

    private static function set_flash($type, $message, $tech = '', $secret = '')
    {
        set_transient(
            self::FLASH . get_current_user_id(),
            array(
                'type'    => $type,
                'message' => $message,
                'tech'    => $tech,
                'secret'  => $secret,
            ),
            120
        );
    }

    private static function get_flash()
    {
        $key = self::FLASH . get_current_user_id();
        $val = get_transient($key);
        if ($val) {
            delete_transient($key);
        }
        return is_array($val) ? $val : null;
    }
}

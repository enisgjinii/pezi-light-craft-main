<?php
/**
 * Artwork lifecycle: verified uploads, pending orphans, shop-manager download.
 * Files that are attached to orders are never deleted by this plugin.
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Artwork
{
    const META_FLAG     = '_pezi_artwork';
    const META_PENDING  = '_pezi_pending';
    const META_ON_ORDER = '_pezi_on_order';
    const CRON_HOOK     = 'pezi_cleanup_artwork';
    const ORPHAN_TTL    = 48 * HOUR_IN_SECONDS;

    public static function init()
    {
        add_action(self::CRON_HOOK, array(__CLASS__, 'cleanup_orphans'));
        add_action('woocommerce_checkout_create_order_line_item', array(__CLASS__, 'mark_order_artwork'), 20, 4);
        add_action('admin_post_pezi_artwork', array(__CLASS__, 'download'));
        add_action('woocommerce_before_delete_order', array(__CLASS__, 'protect_order_files'), 10, 1);
        add_action('before_delete_post', array(__CLASS__, 'protect_order_files_post'), 10, 1);
        if (! wp_next_scheduled(self::CRON_HOOK)) {
            wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', self::CRON_HOOK);
        }
    }

    public static function allowed_mimes()
    {
        return array(
            'jpg|jpeg' => 'image/jpeg',
            'png'      => 'image/png',
            'pdf'      => 'application/pdf',
        );
    }

    public static function parse_reference($value)
    {
        if (! is_string($value) || ! preg_match('/^pezi-att:([1-9][0-9]{0,17})$/', $value, $matches)) {
            return 0;
        }
        return (int) $matches[1];
    }

    public static function is_valid_stored($attach_id)
    {
        $attach_id = absint($attach_id);
        if ($attach_id < 1) {
            return false;
        }
        $post = get_post($attach_id);
        if (! $post || $post->post_type !== 'attachment') {
            return false;
        }
        if ($post->post_status === 'trash') {
            return false;
        }
        if (get_post_meta($attach_id, self::META_FLAG, true) !== '1') {
            return false;
        }
        $mime = (string) get_post_mime_type($attach_id);
        if (! in_array($mime, array('image/jpeg', 'image/png', 'application/pdf'), true)) {
            return false;
        }
        $file = get_attached_file($attach_id);
        return is_string($file) && $file !== '' && file_exists($file);
    }

    public static function handle_upload($file, $replace_ref = '')
    {
        if (! is_array($file) || empty($file['tmp_name'])) {
            return new WP_Error('pezi_missing_file', __('Missing file.', 'pezi-configurator'), array('status' => 400));
        }
        if (! is_uploaded_file($file['tmp_name'])) {
            return new WP_Error('pezi_file', __('Invalid upload.', 'pezi-configurator'), array('status' => 400));
        }

        $name = Pezi_Configurator_Cart::sanitize_filename(isset($file['name']) ? $file['name'] : 'artwork');
        $size = isset($file['size']) ? (int) $file['size'] : 0;
        if ($size <= 0) {
            return new WP_Error('pezi_file', __('That file appears to be empty.', 'pezi-configurator'), array('status' => 400));
        }
        if ($size > 15 * 1024 * 1024) {
            return new WP_Error('pezi_file', __('File is too large (max 15 MB).', 'pezi-configurator'), array('status' => 400));
        }

        $ext = strtolower((string) strrchr($name, '.'));
        if (! in_array($ext, array('.jpg', '.jpeg', '.png', '.pdf'), true)) {
            return new WP_Error('pezi_file', __('Unsupported file. Please upload a JPG, PNG or PDF.', 'pezi-configurator'), array('status' => 400));
        }

        $checked = wp_check_filetype_and_ext($file['tmp_name'], $name, self::allowed_mimes());
        if (empty($checked['ext']) || empty($checked['type'])) {
            return new WP_Error('pezi_file', __('Unsupported file. Please upload a JPG, PNG or PDF.', 'pezi-configurator'), array('status' => 400));
        }
        if (! in_array($checked['type'], array('image/jpeg', 'image/png', 'application/pdf'), true)) {
            return new WP_Error('pezi_file', __('Unsupported file. Please upload a JPG, PNG or PDF.', 'pezi-configurator'), array('status' => 400));
        }

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $overrides = array(
            'test_form' => false,
            'test_type' => true,
            'mimes'     => self::allowed_mimes(),
        );
        $sideload = wp_handle_upload($file, $overrides);
        if (isset($sideload['error'])) {
            return new WP_Error('pezi_upload', $sideload['error'], array('status' => 400));
        }

        $attachment = array(
            'post_mime_type' => $sideload['type'],
            'post_title'     => sanitize_text_field(pathinfo($name, PATHINFO_FILENAME)),
            'post_content'   => '',
            'post_status'    => 'pending',
        );
        $attach_id = wp_insert_attachment($attachment, $sideload['file']);
        if (is_wp_error($attach_id) || ! $attach_id) {
            return new WP_Error('pezi_upload', __('Could not store the file.', 'pezi-configurator'), array('status' => 500));
        }
        wp_update_attachment_metadata($attach_id, wp_generate_attachment_metadata($attach_id, $sideload['file']));
        update_post_meta($attach_id, self::META_FLAG, '1');
        update_post_meta($attach_id, self::META_PENDING, '1');

        $replaced = self::parse_reference($replace_ref);
        if ($replaced) {
            self::delete_pending_owned($replaced);
        }

        return array(
            'ok'        => true,
            'reference' => 'pezi-att:' . (int) $attach_id,
            'filename'  => $name,
            'message'   => __('Artwork uploaded.', 'pezi-configurator'),
        );
    }

    public static function delete_pending_owned($attach_id)
    {
        $attach_id = absint($attach_id);
        if (! $attach_id) {
            return;
        }
        if (get_post_meta($attach_id, self::META_ON_ORDER, true) === '1') {
            return;
        }
        if (get_post_meta($attach_id, self::META_FLAG, true) !== '1') {
            return;
        }
        if (get_post_meta($attach_id, self::META_PENDING, true) !== '1') {
            return;
        }
        wp_delete_attachment($attach_id, true);
    }

    public static function mark_order_artwork($item, $cart_item_key, $values, $order)
    {
        unset($cart_item_key, $order);
        if (empty($values['pezi_artwork_ref'])) {
            return;
        }
        $attach_id = self::parse_reference((string) $values['pezi_artwork_ref']);
        if (! $attach_id || ! self::is_valid_stored($attach_id)) {
            return;
        }
        update_post_meta($attach_id, self::META_ON_ORDER, '1');
        delete_post_meta($attach_id, self::META_PENDING);
        wp_update_post(
            array(
                'ID'          => $attach_id,
                'post_status' => 'private',
            )
        );
        unset($item);
    }

    public static function cleanup_orphans()
    {
        $cutoff = time() - self::ORPHAN_TTL;
        $query  = new WP_Query(
            array(
                'post_type'                => 'attachment',
                'post_status'              => array('pending', 'private', 'inherit'),
                'posts_per_page'           => 50,
                'fields'                   => 'ids',
                'no_found_rows'            => true,
                'update_post_meta_cache'   => false,
                'update_post_term_cache'   => false,
                'date_query'               => array(
                    array(
                        'column'    => 'post_date_gmt',
                        'before'    => gmdate('Y-m-d H:i:s', $cutoff),
                        'inclusive' => true,
                    ),
                ),
                'meta_query'               => array(
                    'relation' => 'AND',
                    array(
                        'key'   => self::META_FLAG,
                        'value' => '1',
                    ),
                    array(
                        'key'   => self::META_PENDING,
                        'value' => '1',
                    ),
                ),
            )
        );
        foreach ($query->posts as $attach_id) {
            if (get_post_meta($attach_id, self::META_ON_ORDER, true) === '1') {
                continue;
            }
            wp_delete_attachment((int) $attach_id, true);
        }
    }

    /**
     * Accurate pending / on-order counts for admin. Never invent numbers.
     *
     * @return array{pending:int,on_order:int}
     */
    public static function counts()
    {
        return array(
            'pending'  => self::count_meta(self::META_PENDING, '1'),
            'on_order' => self::count_meta(self::META_ON_ORDER, '1'),
        );
    }

    private static function count_meta($key, $value)
    {
        $query = new WP_Query(
            array(
                'post_type'              => 'attachment',
                'post_status'            => array('pending', 'private', 'inherit', 'draft'),
                'posts_per_page'         => 1,
                'fields'                 => 'ids',
                'no_found_rows'          => false,
                'update_post_meta_cache' => false,
                'update_post_term_cache' => false,
                'meta_query'             => array(
                    'relation' => 'AND',
                    array(
                        'key'   => self::META_FLAG,
                        'value' => '1',
                    ),
                    array(
                        'key'   => $key,
                        'value' => $value,
                    ),
                ),
            )
        );
        return (int) $query->found_posts;
    }

    /**
     * Explicit admin action only: delete pending PEZI artwork, never order files.
     *
     * @return int Number of attachments deleted.
     */
    public static function clear_pending()
    {
        $deleted = 0;
        for ($pass = 0; $pass < 10; $pass++) {
            $batch = 0;
            $query = new WP_Query(
                array(
                    'post_type'              => 'attachment',
                    'post_status'            => array('pending', 'private', 'inherit', 'draft'),
                    'posts_per_page'         => 100,
                    'fields'                 => 'ids',
                    'no_found_rows'          => true,
                    'update_post_meta_cache' => true,
                    'update_post_term_cache' => false,
                    'meta_query'             => array(
                        'relation' => 'AND',
                        array(
                            'key'   => self::META_FLAG,
                            'value' => '1',
                        ),
                        array(
                            'key'   => self::META_PENDING,
                            'value' => '1',
                        ),
                    ),
                )
            );
            foreach ($query->posts as $attach_id) {
                $attach_id = (int) $attach_id;
                if (get_post_meta($attach_id, self::META_ON_ORDER, true) === '1') {
                    continue;
                }
                if (wp_delete_attachment($attach_id, true)) {
                    $deleted++;
                    $batch++;
                }
            }
            if ($batch < 1) {
                break;
            }
        }
        return $deleted;
    }

    public static function can_download()
    {
        return current_user_can('edit_shop_orders') || current_user_can('manage_woocommerce') || current_user_can('manage_options');
    }

    public static function download_url($attach_id)
    {
        $attach_id = absint($attach_id);
        if (! $attach_id) {
            return '';
        }
        return wp_nonce_url(
            add_query_arg(
                array(
                    'action' => 'pezi_artwork',
                    'id'     => $attach_id,
                ),
                admin_url('admin-post.php')
            ),
            'pezi_artwork_' . $attach_id
        );
    }

    public static function download()
    {
        if (! self::can_download()) {
            wp_die(esc_html__('Not authorized.', 'pezi-configurator'), '', array('response' => 403));
        }
        $attach_id = isset($_GET['id']) ? absint(wp_unslash($_GET['id'])) : 0;
        if (! $attach_id || ! isset($_GET['_wpnonce']) || ! wp_verify_nonce(sanitize_text_field(wp_unslash($_GET['_wpnonce'])), 'pezi_artwork_' . $attach_id)) {
            wp_die(esc_html__('Not authorized.', 'pezi-configurator'), '', array('response' => 403));
        }
        if (! self::is_valid_stored($attach_id)) {
            wp_die(esc_html__('Artwork file is not available.', 'pezi-configurator'), '', array('response' => 404));
        }
        $file = get_attached_file($attach_id);
        $mime = (string) get_post_mime_type($attach_id);
        nocache_headers();
        header('Content-Type: ' . $mime);
        header('Content-Disposition: attachment; filename="' . Pezi_Configurator_Cart::sanitize_filename(basename((string) $file)) . '"');
        header('Content-Length: ' . (string) filesize($file));
        readfile($file);
        exit;
    }

    /**
     * Never delete artwork files because an order was deleted.
     *
     * @param mixed $order Unused.
     */
    public static function protect_order_files($order)
    {
        unset($order);
    }

    public static function protect_order_files_post($post_id)
    {
        if (get_post_meta($post_id, self::META_ON_ORDER, true) === '1') {
            // WordPress is deleting an attachment that lives on an order; abort deletion of the file
            // by leaving the attachment. We cannot cancel core deletes cleanly from here, so this
            // hook is informational. Cleanup never targets on-order files.
            return;
        }
        unset($post_id);
    }
}

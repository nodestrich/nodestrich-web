<?php
declare(strict_types=1);

// These files are loaded by app/bootstrap.php; refuse a direct request for them.
defined('ROOT_PATH') || exit;

function route_page(string $path): array
{
    return match (true) {
        $path === '/' => [
            'Nodestrich - A community for node runners using Nostr',
            'A community for node runners using Nostr. Users of all levels are welcome to join, open channels, share knowledge, and build the Nostr circular economy.',
            render_home_page(),
        ],
        $path === '/highlights' => [
            'Highlights',
            'A curated showcase of Lightning Network apps, tools, and communities worth exploring.',
            render_highlights_page(),
            ['image' => page_social_card_url('highlights'), 'type' => 'website'],
        ],
        $path === '/learn' => [
            'Lightning Network Knowledge Base',
            'Comprehensive guides and documentation for Lightning Network node operators of all levels.',
            render_learn_page(),
            ['image' => page_social_card_url('learn'), 'type' => 'website'],
        ],
        preg_match('#^/learn/(beginner|intermediate|advanced)/([a-z0-9-]+)$#', $path, $matches) === 1 => render_article_route($matches[1] . '/' . $matches[2]),
        $path === '/tools' => [
            'Tools',
            'Interactive Lightning Network tools and a curated directory of resources for node operators.',
            render_tools_page(),
            ['image' => page_social_card_url('tools'), 'type' => 'website'],
        ],
        $path === '/mempool' || $path === '/tools/mempool' => [
            'Mempool Fee Visualizer',
            'Real-time Bitcoin mempool fee pressure gauge, historical benchmarks, dual-axis fee & backlog trends across 2H, 24H, 3D, 1W, 1M, 3M, and 1Y.',
            render_mempool_page(),
            ['image' => page_social_card_url('mempool'), 'type' => 'website'],
        ],
        $path === '/converter' || $path === '/tools/converter' => [
            'Bitcoin Converter',
            'Convert between sats, BTC and 150+ fiat currencies at the live price, travel back to any date since 2010, and chart the BTC price over time.',
            render_converter_page(),
            ['image' => page_social_card_url('converter'), 'type' => 'website'],
        ],
        $path === '/donate' => [
            'Donate',
            'Support the Nodestrich community with a Lightning donation.',
            render_donate_page(),
            ['image' => page_social_card_url('donate'), 'type' => 'website'],
        ],
        $path === '/community' => [
            'Community',
            'Connect with Lightning Network node operators and share knowledge.',
            render_community_page(),
            ['image' => page_social_card_url('community'), 'type' => 'website'],
        ],
        default => render_not_found_route(),
    };
}

function render_donate_page(): string
{
    ob_start();
    ?>
<section class="container page-section donation-page">
  <h1>Keep Nodestrich running</h1>
  <p class="lede">Help Nodestrich continue to provide support resources for the node-running community. Send a few sats with any Lightning wallet.</p>
  <div class="donation-card" data-donation>
    <form data-donation-amount hidden>
      <label for="donation-amount">Donation amount</label>
      <div class="donation-display">
        <input id="donation-amount" name="amount" type="text" inputmode="numeric" autocomplete="off" value="0" maxlength="9" aria-describedby="donation-limits" required>
        <span>sats</span>
      </div>
      <p id="donation-limits" class="muted small" data-donation-limits></p>
      <div class="donation-presets" aria-label="Suggested amounts">
        <button type="button" data-sats="1000">1k</button>
        <button type="button" data-sats="5000">5k</button>
        <button type="button" data-sats="21000">21k</button>
      </div>
      <div class="donation-keypad" aria-label="Amount keypad">
        <?php foreach (['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'delete'] as $key): ?>
          <button type="button" data-key="<?= e($key) ?>"<?= $key === 'delete' ? ' aria-label="Delete last digit"' : '' ?>><?= $key === 'delete' ? '&#9003;' : e($key) ?></button>
        <?php endforeach; ?>
      </div>
      <label class="sr-only" for="donation-comment">Message (optional)</label>
      <input id="donation-comment" name="comment" class="donation-comment" type="text" maxlength="255" placeholder="Message (optional)" value="I’m a Nodestrich supporter!">
      <button class="button primary" type="submit" data-donation-submit disabled>Donate</button>
      <p class="donation-error small" role="alert" data-donation-error></p>
    </form>
    <div class="donation-invoice" data-donation-invoice hidden>
      <h2>Scan to donate</h2>
      <button class="donation-qr-button" type="button" data-donation-zoom aria-label="Enlarge invoice QR code"></button>
      <p class="muted small">Tap the QR code to enlarge</p>
      <p data-donation-total></p>
      <button class="button primary" type="button" data-copy-invoice>Copy invoice</button>
      <a class="button secondary" data-open-invoice>Open in wallet</a>
      <button class="button secondary" type="button" data-donation-back>Change amount</button>
      <p class="muted small" role="status" data-donation-status></p>
    </div>
    <div data-donation-paid hidden>
      <h2>Thank you! &#128156;</h2>
      <p>Your donation helps keep the flock flying.</p>
      <button class="button secondary" type="button" data-donation-again>Send another</button>
    </div>
    <div class="donation-address">
      <img src="<?= asset('assets/donation-address.svg') ?>" width="240" height="240" alt="QR code for Lightning address nodestrich@nodestrich.com" data-donation-address-qr>
      <a href="lightning:nodestrich@nodestrich.com" class="donation-address-link">nodestrich@nodestrich.com</a>
      <button class="button secondary" type="button" data-copy-address hidden>Copy Lightning address</button>
      <p class="muted small" data-donation-help>Scan or copy the address to send sats from any Lightning wallet.</p>
      <button class="donation-text-button" type="button" data-donation-address-toggle hidden>Show address QR code</button>
    </div>
    <p class="sr-only" role="status" data-donation-copy-status></p>
  </div>
  <dialog class="donation-dialog" aria-label="Enlarged invoice QR code" data-donation-dialog>
    <div data-donation-large-qr></div>
    <form method="dialog"><button class="button secondary">Close</button></form>
  </dialog>
</section>
<script defer src="<?= asset('assets/qrcode-generator.js') ?>"></script>
<script defer src="<?= asset('assets/donate.js') ?>"></script>
<?php
    return (string) ob_get_clean();
}

function handle_signal_redirect(): void
{
    $inviteUrl = (string) app_config('signal_invite_url');
    if ($inviteUrl !== '') {
        redirect_to($inviteUrl);
        return;
    }

    redirect_to('/community');
}

function handle_node_redirect(): void
{
    redirect_to('https://amboss.space/node/022ea68ac7588959a6a4829a5ff176c296329d614b90b3f5f4456b5d6130ea50f6');
}

function render_home_page(): string
{
    $data = get_community_info();
    $community = $data['community'] ?? null;
    $members = $data['members'] ?? [];
    $error = $data['error'] ?? null;

    ob_start();
    ?>
<section class="container page-section">
  <div class="hero">
    <div class="hero-copy">
      <?php $online = count(filter_active_members($members)); ?>
      <?php if ($online > 0): ?><span class="eyebrow"><?= e((string) $online) ?> nodes online</span><?php endif; ?>
      <h1>Run a node.<br>Join the flock.</h1>
      <p>
        Nodestrich is a community for node runners using Nostr. Users of all levels are welcome to join,
        open channels, share knowledge, and build the Nostr circular economy.
      </p>
      <div class="join-path">
        <h2 class="join-title">Become a member</h2>
        <ol class="join-steps">
          <li>
            <a class="join-step" href="https://amboss.space/community/6d41c0bd-6e39-40a2-a062-a809c2e8c2b5" target="_blank" rel="noopener noreferrer">
              <span class="step-num">1</span>
              <img src="<?= asset('icon_amboss.png') ?>" alt="" class="icon-uncropped">
              <span class="step-text"><strong>Sign up on Amboss</strong><small>Create an account and join the Nodestrich community.</small></span>
              <span class="step-arrow" aria-hidden="true">&#8594;</span>
            </a>
          </li>
          <li>
            <a class="join-step" href="/signal" target="_blank" rel="noopener noreferrer">
              <span class="step-num">2</span>
              <img src="<?= asset('icon_Signal.png') ?>" alt="">
              <span class="step-text"><strong>Join the Signal group</strong><small>Request approval there to complete your membership.</small></span>
              <span class="step-arrow" aria-hidden="true">&#8594;</span>
            </a>
          </li>
        </ol>
        <a class="updates-link" href="https://primal.net/p/npub1hxfkcs9gvtm49702rmwn2aeuvhkd2w6f0svm4sl84g8glhzx5u9srk5p6t" target="_blank" rel="noopener noreferrer">
          <img src="<?= asset('icon_nostr.png') ?>" alt="">
          <span><span class="updates-label">Stay updated:</span> <strong>Follow us on Nostr</strong> for general info and updates.</span>
        </a>
      </div>
    </div>
    <div class="core" aria-hidden="true">
      <span class="ring r1"></span><span class="ring r2"></span>
      <img src="<?= asset('web-app-manifest-512x512.png') ?>" alt="" class="logomark">
    </div>
  </div>

  <?= render_mempool_home_strip() ?>
  <?= render_converter_home_strip() ?>

  <div class="section-heading">
    <h2>Community stats</h2>
  </div>

  <?php if (is_array($community)): ?>
    <div class="stat-grid" data-community-stats>
      <article class="stat-card">
        <strong class="js-counter" data-target="<?= e((string) $community['member_count']) ?>"><?= e((string) $community['member_count']) ?></strong>
        <span>Members</span>
      </article>
      <article class="stat-card">
        <?php $activeCount = count(filter_active_members($members)); ?>
        <strong class="js-counter" data-target="<?= e((string) $activeCount) ?>"><?= e((string) $activeCount) ?></strong>
        <span>Active Nodes</span>
      </article>
      <article class="stat-card">
        <strong class="js-counter" data-target="<?= e((string) $community['community_stats']['total_channels']) ?>"><?= e((string) $community['community_stats']['total_channels']) ?></strong>
        <span>Channels</span>
      </article>
      <article class="stat-card">
        <?php $capacity = (int) floor(((int) $community['community_stats']['total_capacity']) / 100000000); ?>
        <strong class="js-counter" data-target="<?= e((string) $capacity) ?>"><?= e((string) $capacity) ?></strong>
        <span>BTC Capacity</span>
      </article>
    </div>
  <?php else: ?>
    <div class="notice error">
      <p>Unable to load community data<?= $error ? ': ' . e($error) : '.' ?></p>
      <p>Configure the Amboss API key in <code>config.local.php</code> to enable live stats.</p>
    </div>
  <?php endif; ?>

  <?php if (is_array($members) && count($members) > 0): ?>
    <?= render_member_directory($members) ?>
  <?php endif; ?>
</section>
<?php
    return (string) ob_get_clean();
}

function filter_active_members(array $members): array
{
    return array_values(array_filter($members, static function (array $member): bool {
        $capacity = (int) ($member['capacity_sats'] ?? 0);
        $channels = (int) ($member['channels'] ?? 0);

        return $capacity > 0 && $channels > 0;
    }));
}

function render_member_directory(array $members): string
{
    $members = filter_active_members($members);

    ob_start();
    ?>
<section class="member-directory">
  <div class="directory-toolbar">
    <h2>Nodes</h2>
    <div class="toolbar-actions">
      <input type="search" placeholder="Search nodes..." data-member-search>
      <select data-member-sort aria-label="Sort nodes">
        <option value="default">Sort: Default</option>
        <option value="capacity">Sort: Capacity</option>
        <option value="channels">Sort: Channels</option>
      </select>
      <button type="button" class="sort-direction" data-member-sort-direction aria-label="Reverse sort order" aria-pressed="false">&#8595;</button>
      <span class="muted small" data-member-count><?= count($members) ?> of <?= count($members) ?></span>
    </div>
  </div>

  <div class="member-grid" data-member-grid>
    <?php foreach ($members as $member): ?>
      <?php $alias = normalize_member_alias((string) ($member['alias'] ?? ''), (string) ($member['pub_key'] ?? '')); ?>
      <?php $pubKey = (string) ($member['pub_key'] ?? ''); ?>
      <?php $capacity = (int) ($member['capacity_sats'] ?? 0); ?>
      <?php $channels = (int) ($member['channels'] ?? 0); ?>
      <a
        href="https://amboss.space/node/<?= e($pubKey) ?>"
        target="_blank"
        rel="noopener noreferrer"
        class="member-card"
        data-member="<?= e(strtolower($alias)) ?>"
        data-capacity="<?= e((string) $capacity) ?>"
        data-channels="<?= e((string) $channels) ?>"
      >
        <span class="member-card__name"><?= e($alias) ?></span>
        <span class="member-card__row">
          <span>Capacity</span>
          <strong><?= e(format_node_capacity($capacity)) ?></strong>
        </span>
        <span class="member-card__row">
          <span>Channels</span>
          <strong><?= e(number_format($channels)) ?></strong>
        </span>
      </a>
    <?php endforeach; ?>
  </div>
  <p class="empty-state" data-member-empty hidden>No nodes found.</p>
</section>
<?php
    return (string) ob_get_clean();
}

function format_node_capacity(int $sats): string
{
    if ($sats <= 0) {
        return '- BTC';
    }

    $btc = $sats / 100000000;
    $decimals = $btc >= 1 ? 2 : 3;
    $formatted = number_format($btc, $decimals, '.', '');
    $formatted = rtrim(rtrim($formatted, '0'), '.');

    return $formatted . ' BTC';
}

function render_highlights_page(): string
{
    $highlights = get_all_highlights();
    $labels = [
        'all' => 'All',
        'community' => 'Community',
        'social' => 'Social',
        'commerce' => 'Commerce',
        'tools' => 'Tools',
        'physical' => 'Physical',
    ];
    $order = ['all', 'community', 'social', 'commerce', 'tools', 'physical'];
    $present = array_values(array_filter($order, static function (string $category) use ($highlights): bool {
        if ($category === 'all') {
            return true;
        }

        foreach ($highlights as $highlight) {
            if ($highlight['category'] === $category) {
                return true;
            }
        }

        return false;
    }));

    ob_start();
    ?>
<section class="container page-section">
  <h1>Lightning Highlights</h1>
  <p class="lede">
    A curated collection of apps, tools, platforms, and communities pushing the Lightning
    Network forward. Browse by category or explore them all.
  </p>

  <div data-filter-scope>
    <div class="filter-tabs" role="tablist" aria-label="Highlight categories">
      <?php foreach ($present as $category): ?>
        <button type="button" class="filter-tab<?= $category === 'all' ? ' is-active' : '' ?>" data-filter="<?= e($category) ?>">
          <?= e($labels[$category] ?? $category) ?>
        </button>
      <?php endforeach; ?>
    </div>

    <div class="card-grid three">
      <?php foreach ($highlights as $highlight): ?>
        <a href="<?= e($highlight['url']) ?>" target="_blank" rel="noopener noreferrer" class="directory-card" data-category="<?= e($highlight['category']) ?>">
          <div class="card-heading">
            <h2><?= e($highlight['title']) ?></h2>
            <span class="pill"><?= e($highlight['category']) ?></span>
          </div>
          <p><?= e($highlight['description']) ?></p>
          <p class="excerpt"><?= e(strtok($highlight['content'], "\n") ?: '') ?></p>
          <div class="card-footer">
            <div class="tag-row">
              <?php foreach (array_slice($highlight['tags'], 0, 3) as $tag): ?>
                <span><?= e($tag) ?></span>
              <?php endforeach; ?>
            </div>
            <span class="visit-label">Visit</span>
          </div>
        </a>
      <?php endforeach; ?>
    </div>
    <p class="empty-state" data-filter-empty hidden>No highlights in this category yet.</p>
  </div>
</section>
<?php
    return (string) ob_get_clean();
}

function render_learn_page(): string
{
    $content = get_all_content();
    $categoryCopy = [
        'beginner' => ['Beginner', 'Start your Lightning Network journey'],
        'intermediate' => ['Intermediate', 'Expand your node operations'],
        'advanced' => ['Advanced', 'Master Lightning Network'],
    ];

    ob_start();
    ?>
<section class="container page-section">
  <h1>Lightning Network Knowledge Base</h1>
  <p class="lede">Comprehensive guides and documentation for Lightning Network node operators of all levels.</p>

  <div class="category-grid">
    <?php foreach (LEARN_CATEGORIES as $category): ?>
      <?php $items = array_values(array_filter($content, static fn(array $item): bool => $item['category'] === $category)); ?>
      <article class="panel">
        <h2><?= e($categoryCopy[$category][0]) ?></h2>
        <p class="muted"><?= e($categoryCopy[$category][1]) ?></p>
        <div class="link-stack">
          <?php foreach ($items as $article): ?>
            <a href="/learn/<?= e($article['slug']) ?>">
              <strong><?= e($article['title']) ?></strong>
              <span><?= e($article['description']) ?></span>
            </a>
          <?php endforeach; ?>
        </div>
      </article>
    <?php endforeach; ?>
  </div>

  <section class="subsection">
    <h2>All Articles</h2>
    <div class="card-grid two">
      <?php foreach ($content as $article): ?>
        <a href="/learn/<?= e($article['slug']) ?>" class="article-card">
          <div class="card-heading">
            <h3><?= e($article['title']) ?></h3>
            <span class="pill"><?= e($article['category']) ?></span>
          </div>
          <p><?= e($article['description']) ?></p>
          <div class="tag-row">
            <?php foreach ($article['tags'] as $tag): ?>
              <span><?= e($tag) ?></span>
            <?php endforeach; ?>
          </div>
        </a>
      <?php endforeach; ?>
    </div>
  </section>
</section>
<?php
    return (string) ob_get_clean();
}

function render_article_route(string $slug): array
{
    $article = get_content_by_slug($slug);
    if (!$article) {
        return render_not_found_route();
    }

    ob_start();
    ?>
<section class="container page-section">
  <nav class="breadcrumb" aria-label="Breadcrumb">
    <a href="/learn">Knowledge Base</a>
    <span>/</span>
    <span><?= e(ucfirst($article['category'])) ?></span>
    <span>/</span>
    <span><?= e($article['title']) ?></span>
  </nav>

  <header class="article-header">
    <div class="article-title-row">
      <h1><?= e($article['title']) ?></h1>
      <span class="pill strong"><?= e($article['category']) ?></span>
    </div>
    <p class="lede"><?= e($article['description']) ?></p>
    <div class="tag-row">
      <?php foreach ($article['tags'] as $tag): ?>
        <span><?= e($tag) ?></span>
      <?php endforeach; ?>
    </div>
  </header>

  <article class="article-body">
    <?= render_markdown($article['content']) ?>
  </article>

  <footer class="article-footer">
    <a href="/learn">Back to Knowledge Base</a>
    <?php if ($article['updatedAt'] !== ''): ?>
      <span>Last updated: <?= e(format_date($article['updatedAt'])) ?></span>
    <?php endif; ?>
  </footer>
</section>
<?php
    return [
        $article['title'],
        $article['description'],
        (string) ob_get_clean(),
        ['image' => social_card_url($article), 'type' => 'article'],
    ];
}

function render_tools_page(): string
{
    $labels = tool_category_labels();
    $order = tool_category_order();
    $tools = tool_directory();

    ob_start();
    ?>
<section class="container page-section">
  <h1>Node Runner Tools</h1>
  <p class="lede">
    Interactive tools for Lightning Network operations, plus a curated directory of essential
    resources for node operators.
  </p>
  <p class="button-row"><a class="button secondary inline" href="#tool-directory">Skip to Tool Directory &#8628;</a></p>

  <section class="subsection">
    <h2>Interactive Tools</h2>
    <div class="tool-stack">
      <?= render_mempool_tools_card() ?>
      <?= render_bolt11_tool() ?>
      <?= render_converter_tools_card() ?>
      <?= render_channel_calculator_tool() ?>
    </div>
  </section>

  <section class="subsection">
    <h2 id="tool-directory">Tool Directory</h2>
    <div data-filter-scope>
      <div class="filter-tabs" role="tablist" aria-label="Tool categories">
        <button type="button" class="filter-tab is-active" data-filter="all">All</button>
        <?php foreach ($order as $category): ?>
          <button type="button" class="filter-tab" data-filter="<?= e($category) ?>"><?= e($labels[$category]) ?></button>
        <?php endforeach; ?>
      </div>

      <div class="card-grid three">
        <?php foreach ($tools as $tool): ?>
          <a href="<?= e($tool['url']) ?>" target="_blank" rel="noopener noreferrer" class="directory-card" data-category="<?= e($tool['category']) ?>">
            <div class="card-heading">
              <h3><?= e($tool['name']) ?></h3>
              <span class="pill"><?= e($labels[$tool['category']]) ?></span>
            </div>
            <p><?= e($tool['description']) ?></p>
            <div class="card-footer right">
              <span class="visit-label">Visit</span>
            </div>
          </a>
        <?php endforeach; ?>
      </div>
      <p class="empty-state" data-filter-empty hidden>No tools in this category.</p>
    </div>
  </section>
</section>
<?php
    return (string) ob_get_clean();
}

function render_mempool_home_strip(): string
{
    ob_start();
    ?>
<a class="mempool-home-strip" href="/mempool" data-mempool-slim aria-label="Live Bitcoin mempool fees — open full fee visualizer">
  <div class="mempool-slim-brand">
    <svg class="mempool-slim-arc" viewBox="0 0 220 124" aria-hidden="true">
      <path d="M 22 106 A 88 88 0 0 1 37.7 55.8" fill="none" stroke="#16c784" stroke-width="20" stroke-linecap="butt"/>
      <path d="M 39.9 52.8 A 88 88 0 0 1 81.1 22.9" fill="none" stroke="#93d900" stroke-width="20" stroke-linecap="butt"/>
      <path d="M 84.6 21.8 A 88 88 0 0 1 135.4 21.8" fill="none" stroke="#f3d42f" stroke-width="20" stroke-linecap="butt"/>
      <path d="M 138.9 22.9 A 88 88 0 0 1 180.1 52.8" fill="none" stroke="#ea8c00" stroke-width="20" stroke-linecap="butt"/>
      <path d="M 182.3 55.8 A 88 88 0 0 1 198 106" fill="none" stroke="#ea3943" stroke-width="20" stroke-linecap="butt"/>
      <circle cx="110" cy="18" r="11" fill="#ffffff" stroke="#090412" stroke-width="4" data-mp-gauge-dot/>
    </svg>
    <div class="mempool-slim-title">
      <span class="mempool-slim-kicker"><span class="mempool-slim-live-dot" aria-hidden="true"></span>Mempool Fees</span>
      <span class="mempool-zone-pill" data-mp-gauge-zone>Loading…</span>
    </div>
  </div>

  <div class="mempool-slim-metrics">
    <div class="mempool-slim-metric">
      <span>High</span>
      <strong><em data-mp-fee-fastest>—</em> <small>sat/vB</small></strong>
    </div>
    <div class="mempool-slim-metric">
      <span>Med</span>
      <strong><em data-mp-fee-halfhour>—</em> <small>sat/vB</small></strong>
    </div>
    <div class="mempool-slim-metric">
      <span>Low</span>
      <strong><em data-mp-fee-hour>—</em> <small>sat/vB</small></strong>
    </div>
    <div class="mempool-slim-metric is-backlog">
      <span>Backlog</span>
      <strong data-mp-backlog>—</strong>
    </div>
    <div class="mempool-slim-spark-wrap" aria-hidden="true">
      <canvas class="mempool-slim-spark" data-mp-spark width="84" height="26"></canvas>
    </div>
  </div>

  <span class="mempool-slim-cta">Fee chart <span class="mempool-slim-arrow" aria-hidden="true">&#8594;</span></span>
</a>
<script defer src="<?= asset('assets/mempool.js') ?>"></script>
<?php
    return (string) ob_get_clean();
}

/** Homepage glance strip: live BTC price in the visitor's converter currency, linking to /converter. */
function render_converter_home_strip(): string
{
    return <<<'HTML'
<a class="mempool-home-strip xconv-home-strip" href="/converter" data-xconv-slim aria-label="Live Bitcoin price — open the Bitcoin Converter">
  <div class="mempool-slim-brand">
    <span class="xconv-slim-coin" aria-hidden="true">&#8383;</span>
    <span class="mempool-slim-kicker"><span class="mempool-slim-live-dot" aria-hidden="true"></span>Bitcoin Price</span>
  </div>

  <div class="mempool-slim-metrics">
    <div class="mempool-slim-metric is-price">
      <span>1 BTC</span>
      <strong data-xconv-slim-price>—</strong>
    </div>
    <div class="mempool-slim-metric">
      <span>Sats</span>
      <strong data-xconv-slim-sats>—</strong>
    </div>
    <div class="mempool-slim-metric">
      <span>24h</span>
      <strong data-xconv-slim-change>—</strong>
    </div>
    <div class="mempool-slim-spark-wrap" aria-hidden="true">
      <svg class="mempool-slim-spark" viewBox="0 0 84 26" preserveAspectRatio="none"><path class="xconv-slim-line" data-xconv-slim-spark d=""/></svg>
    </div>
  </div>

  <span class="mempool-slim-cta">Converter <span class="mempool-slim-arrow" aria-hidden="true">&#8594;</span></span>
</a>
HTML
        . '<script defer src="' . e(asset('assets/converter.js')) . '"></script>';
}

function render_mempool_tools_card(): string
{
    ob_start();
    ?>
<article class="tool-panel mempool-compact" id="mempool-fees" data-mempool-compact>
  <div class="mempool-compact-head">
    <div>
      <div class="mempool-compact-title-row">
        <h3>Mempool Fee Visualizer</h3>
        <span class="mempool-status-pill" data-mp-status>
          <span class="mempool-dot" aria-hidden="true"></span>
          <span data-mp-status-text>Connecting…</span>
        </span>
      </div>
      <p class="muted">Real-time Bitcoin fee pressure gauge, 24H trend, and recommended sat/vB tiers.</p>
    </div>
    <div class="mempool-compact-actions">
      <a class="button primary inline mempool-btn-sm" href="/mempool">Open full visualizer &#8599;</a>
    </div>
  </div>

  <div class="mempool-compact-body">
    <div class="mempool-compact-gauge">
      <div class="mempool-compact-gauge-svg-wrap">
        <svg class="mempool-gauge-svg" viewBox="0 0 220 126" role="img" aria-label="Mempool fee pressure gauge">
          <path d="M 22 108 A 88 88 0 0 1 37.7 57.8" fill="none" stroke="#16c784" stroke-width="15" stroke-linecap="butt"/>
          <path d="M 39.9 54.8 A 88 88 0 0 1 81.1 24.9" fill="none" stroke="#93d900" stroke-width="15" stroke-linecap="butt"/>
          <path d="M 84.6 23.8 A 88 88 0 0 1 135.4 23.8" fill="none" stroke="#f3d42f" stroke-width="15" stroke-linecap="butt"/>
          <path d="M 138.9 24.9 A 88 88 0 0 1 180.1 54.8" fill="none" stroke="#ea8c00" stroke-width="15" stroke-linecap="butt"/>
          <path d="M 182.3 57.8 A 88 88 0 0 1 198 108" fill="none" stroke="#ea3943" stroke-width="15" stroke-linecap="butt"/>
          <circle cx="110" cy="20" r="8.5" fill="#ffffff" stroke="#090412" stroke-width="3" data-mp-gauge-dot/>
        </svg>
        <div class="mempool-compact-gauge-val">
          <strong data-mp-gauge-val>—</strong>
          <span>sat/vB</span>
        </div>
      </div>
      <span class="mempool-zone-pill" data-mp-gauge-zone>—</span>
    </div>

    <div class="mempool-compact-metrics">
      <div class="mempool-compact-tiers">
        <div class="mempool-mini-tier is-high">
          <span>High ~10m</span>
          <strong><em data-mp-fee-fastest>—</em> <small>sat/vB</small></strong>
        </div>
        <div class="mempool-mini-tier is-med">
          <span>Med ~30m</span>
          <strong><em data-mp-fee-halfhour>—</em> <small>sat/vB</small></strong>
        </div>
        <div class="mempool-mini-tier is-low">
          <span>Low ~60m</span>
          <strong><em data-mp-fee-hour>—</em> <small>sat/vB</small></strong>
        </div>
        <div class="mempool-mini-tier is-econ">
          <span>Economy</span>
          <strong><em data-mp-fee-economy>—</em> <small>sat/vB</small></strong>
        </div>
      </div>
      <div class="mempool-compact-meta muted small">
        <span>Backlog: <strong data-mp-backlog>—</strong></span>
        <span>24H Min/Max: <strong data-mp-24h-range>—</strong></span>
        <span>Tip: <strong data-mp-tip-height>—</strong></span>
      </div>
    </div>

    <a class="mempool-compact-spark" href="/mempool" aria-label="Expand to full Mempool Fee Visualizer">
      <div class="mempool-compact-spark-head">
        <span>24H Fee Trend</span>
        <strong data-mp-24h-delta>—</strong>
      </div>
      <canvas class="mempool-spark-canvas" data-mp-spark></canvas>
    </a>
  </div>
</article>
<script defer src="<?= asset('assets/mempool.js') ?>"></script>
<?php
    return (string) ob_get_clean();
}

function render_mempool_page(): string
{
    ob_start();
    ?>
<section class="container page-section">
  <nav class="breadcrumb" aria-label="Breadcrumb">
    <a href="/tools">Tools</a>
    <span>/</span>
    <span>Mempool Fee Visualizer</span>
  </nav>
  <h1>Mempool Fee Visualizer</h1>
  <p class="lede">
    Real-time Bitcoin mempool fee pressure gauge, historical benchmarks, dual-axis fee &amp; backlog trends
    (2H, 24H, 3D, 1W, 1M, 3M, 1Y), projected blocks, and multi-feed estimator cross-checks.
  </p>
  <?= render_mempool_visualizer_tool(true) ?>
</section>
<?php
    return (string) ob_get_clean();
}

function render_mempool_visualizer_tool(bool $standalone = false): string
{
    ob_start();
    ?>
<article class="tool-panel mempool-panel" id="mempool-fees" data-mempool-visualizer>
  <header class="mempool-header">
    <div class="mempool-heading">
      <?php if (!$standalone): ?>
        <h3>Mempool Fee Index &amp; Live Visualizer</h3>
        <p class="muted">Real-time Bitcoin fee pressure gauge, historical fee benchmarks, and dual-axis fee &amp; backlog trends powered by Mempool.space &amp; Blockstream Esplora.</p>
      <?php else: ?>
        <h2 class="mempool-subhead">Bitcoin Mempool Fee Index</h2>
        <p class="muted">Streams live ticks over WebSocket with automatic REST fallback.</p>
      <?php endif; ?>
    </div>
    <div class="mempool-header-actions">
      <span class="mempool-status-pill" data-mp-status>
        <span class="mempool-dot" aria-hidden="true"></span>
        <span data-mp-status-text>Connecting…</span>
      </span>
      <span class="mempool-updated muted small" data-mp-updated>—</span>
      <button type="button" class="button secondary mempool-btn-sm" data-mp-refresh title="Refresh all feeds">Refresh</button>
      <?php if (!$standalone): ?>
        <a class="button secondary inline mempool-btn-sm" href="/mempool">Full view</a>
      <?php endif; ?>
    </div>
  </header>

  <div class="notice error" data-mp-error hidden></div>

  <div class="mempool-cmc-grid">
    <aside class="mempool-sidebar" aria-label="Fee pressure gauge and historical benchmarks">
      <div class="mempool-side-card mempool-gauge-card">
        <div class="mempool-side-title">
          <h4>Mempool Fee Pressure</h4>
          <span class="mempool-zone-pill" data-mp-gauge-zone>—</span>
        </div>
        <div class="mempool-gauge-wrap">
          <svg class="mempool-gauge-svg" viewBox="0 0 220 126" role="img" aria-label="Mempool fee pressure gauge" data-mp-gauge-svg>
            <!-- 5 color-coded arc segments: Ultra Low, Low, Moderate, Elevated, Congested -->
            <path d="M 22 108 A 88 88 0 0 1 37.7 57.8" fill="none" stroke="#16c784" stroke-width="14" stroke-linecap="butt"/>
            <path d="M 39.9 54.8 A 88 88 0 0 1 81.1 24.9" fill="none" stroke="#93d900" stroke-width="14" stroke-linecap="butt"/>
            <path d="M 84.6 23.8 A 88 88 0 0 1 135.4 23.8" fill="none" stroke="#f3d42f" stroke-width="14" stroke-linecap="butt"/>
            <path d="M 138.9 24.9 A 88 88 0 0 1 180.1 54.8" fill="none" stroke="#ea8c00" stroke-width="14" stroke-linecap="butt"/>
            <path d="M 182.3 57.8 A 88 88 0 0 1 198 108" fill="none" stroke="#ea3943" stroke-width="14" stroke-linecap="butt"/>
            <circle cx="110" cy="20" r="8" fill="#ffffff" stroke="#090412" stroke-width="3" data-mp-gauge-dot/>
          </svg>
          <div class="mempool-gauge-readout">
            <strong data-mp-gauge-val>—</strong>
            <span>sat/vB · Next Block</span>
          </div>
        </div>
        <p class="mempool-gauge-hint muted small" data-mp-gauge-hint>Loading live mempool pressure…</p>
      </div>

      <div class="mempool-side-card">
        <h4>Historical Values</h4>
        <div class="mempool-bench-list">
          <div class="mempool-bench-row">
            <span>2 Hours Ago</span>
            <span class="mempool-zone-pill" data-mp-hist-2h>—</span>
          </div>
          <div class="mempool-bench-row">
            <span>Yesterday</span>
            <span class="mempool-zone-pill" data-mp-hist-24h>—</span>
          </div>
          <div class="mempool-bench-row">
            <span>Last Week</span>
            <span class="mempool-zone-pill" data-mp-hist-1w>—</span>
          </div>
          <div class="mempool-bench-row">
            <span>Last Month</span>
            <span class="mempool-zone-pill" data-mp-hist-1m>—</span>
          </div>
        </div>
      </div>

      <div class="mempool-side-card">
        <h4>Yearly High &amp; Low</h4>
        <div class="mempool-bench-list">
          <div class="mempool-bench-row">
            <div>
              <strong>Yearly High</strong>
              <small data-mp-yr-high-date>—</small>
            </div>
            <span class="mempool-zone-pill" data-mp-yr-high>—</span>
          </div>
          <div class="mempool-bench-row">
            <div>
              <strong>Yearly Low</strong>
              <small data-mp-yr-low-date>—</small>
            </div>
            <span class="mempool-zone-pill" data-mp-yr-low>—</span>
          </div>
        </div>
      </div>
    </aside>

    <section class="mempool-chart-card" aria-label="Fee trend chart over time">
      <div class="mempool-chart-top">
        <div>
          <h4>Mempool Fee &amp; Backlog Chart</h4>
          <p class="muted small" data-mp-chart-subtitle>Fee rate (left axis, color-graded by pressure) with mempool backlog (right axis) and tx inflow volume</p>
        </div>
        <div class="mempool-chart-controls-right">
          <div class="mempool-period-tabs" role="tablist" aria-label="Time period">
            <button type="button" class="mempool-tab" data-mp-period="2h" role="tab" aria-selected="false">2H</button>
            <button type="button" class="mempool-tab is-active" data-mp-period="24h" role="tab" aria-selected="true">24H</button>
            <button type="button" class="mempool-tab" data-mp-period="3d" role="tab" aria-selected="false">3D</button>
            <button type="button" class="mempool-tab" data-mp-period="1w" role="tab" aria-selected="false">1W</button>
            <button type="button" class="mempool-tab" data-mp-period="1m" role="tab" aria-selected="false">1M</button>
            <button type="button" class="mempool-tab" data-mp-period="3m" role="tab" aria-selected="false">3M</button>
            <button type="button" class="mempool-tab" data-mp-period="1y" role="tab" aria-selected="false">1Y</button>
          </div>
        </div>
      </div>

      <div class="mempool-chart-subbar">
        <div class="mempool-mode-tabs" role="tablist" aria-label="Chart mode">
          <button type="button" class="mempool-tab is-active" data-mp-mode="fees" role="tab" aria-selected="true">Fee &amp; Backlog</button>
          <button type="button" class="mempool-tab" data-mp-mode="depth" role="tab" aria-selected="false">Mempool Depth</button>
          <button type="button" class="mempool-tab" data-mp-mode="blocks" role="tab" aria-selected="false">Confirmed Blocks</button>
        </div>

        <div class="mempool-scale-toggle" role="group" aria-label="Y-axis scale">
          <button type="button" class="mempool-chip is-active" data-mp-scale="linear">Linear</button>
          <button type="button" class="mempool-chip" data-mp-scale="log">Log</button>
        </div>
      </div>

      <div class="mempool-legend" data-mp-legend></div>

      <div class="mempool-chart-wrap" data-mp-chart-wrap>
        <canvas class="mempool-canvas" data-mp-canvas aria-label="Bitcoin mempool fee chart over time"></canvas>
        <div class="mempool-chart-loading" data-mp-chart-loading hidden>Loading historical feed…</div>
        <div class="mempool-tooltip" data-mp-tooltip hidden></div>
      </div>

      <div class="mempool-chart-summary" data-mp-chart-summary>
        <div><span>Latest</span><strong data-mp-sum-latest>—</strong></div>
        <div><span>Period Avg</span><strong data-mp-sum-avg>—</strong></div>
        <div><span>Period Min / Max</span><strong data-mp-sum-minmax>—</strong></div>
        <div><span>Period Change</span><strong data-mp-sum-delta>—</strong></div>
      </div>
    </section>
  </div>

  <div class="mempool-telemetry" data-mp-telemetry>
    <div class="mempool-stat">
      <span>Unconfirmed Txs</span>
      <strong data-mp-tx-count>—</strong>
      <small data-mp-backlog>—</small>
    </div>
    <div class="mempool-stat">
      <span>Inflow vs Block Cap</span>
      <strong data-mp-inflow>—</strong>
      <small data-mp-flow-state>1,667 vB/s cap</small>
    </div>
    <div class="mempool-stat">
      <span>Difficulty Retarget</span>
      <strong data-mp-da-change>—</strong>
      <small data-mp-da-meta>—</small>
    </div>
    <div class="mempool-stat">
      <span>BTC / USD</span>
      <strong data-mp-btc-price>—</strong>
      <small data-mp-tip-height>Tip: —</small>
    </div>
  </div>

  <section class="mempool-section" aria-label="Recommended fees and transaction cost estimator">
    <div class="mempool-section-bar">
      <h4>Recommended Fee Tiers</h4>
      <div class="mempool-tx-presets" role="group" aria-label="Transaction size presets">
        <button type="button" class="mempool-chip is-active" data-mp-vbytes="141">SegWit 141 vB</button>
        <button type="button" class="mempool-chip" data-mp-vbytes="111">Taproot 111 vB</button>
        <button type="button" class="mempool-chip" data-mp-vbytes="154">LN Open 154 vB</button>
        <button type="button" class="mempool-chip" data-mp-vbytes="138">LN Close 138 vB</button>
        <button type="button" class="mempool-chip" data-mp-vbytes="310">Force Close 310 vB</button>
        <label class="mempool-custom-vb">
          <span class="sr-only">Custom transaction size in vBytes</span>
          <input type="number" min="50" max="100000" step="1" value="141" data-mp-custom-vb aria-label="Custom vBytes">
          <span>vB</span>
        </label>
      </div>
    </div>

    <div class="mempool-fee-grid" data-mp-fee-grid>
      <button type="button" class="mempool-fee-card is-high" data-mp-fee-card="fastest">
        <div class="mempool-fee-top">
          <span class="mempool-fee-label">High Priority</span>
          <span class="mempool-fee-eta">~10 min</span>
        </div>
        <div class="mempool-fee-rate"><strong data-mp-fee-fastest>—</strong> <span>sat/vB</span></div>
        <div class="mempool-fee-cost" data-mp-cost-fastest>—</div>
      </button>
      <button type="button" class="mempool-fee-card is-med" data-mp-fee-card="halfHour">
        <div class="mempool-fee-top">
          <span class="mempool-fee-label">Medium Priority</span>
          <span class="mempool-fee-eta">~30 min</span>
        </div>
        <div class="mempool-fee-rate"><strong data-mp-fee-halfhour>—</strong> <span>sat/vB</span></div>
        <div class="mempool-fee-cost" data-mp-cost-halfhour>—</div>
      </button>
      <button type="button" class="mempool-fee-card is-low" data-mp-fee-card="hour">
        <div class="mempool-fee-top">
          <span class="mempool-fee-label">Low Priority</span>
          <span class="mempool-fee-eta">~60 min</span>
        </div>
        <div class="mempool-fee-rate"><strong data-mp-fee-hour>—</strong> <span>sat/vB</span></div>
        <div class="mempool-fee-cost" data-mp-cost-hour>—</div>
      </button>
      <button type="button" class="mempool-fee-card is-econ" data-mp-fee-card="economy">
        <div class="mempool-fee-top">
          <span class="mempool-fee-label">Economy / Floor</span>
          <span class="mempool-fee-eta" data-mp-fee-min>min —</span>
        </div>
        <div class="mempool-fee-rate"><strong data-mp-fee-economy>—</strong> <span>sat/vB</span></div>
        <div class="mempool-fee-cost" data-mp-cost-economy>—</div>
      </button>
    </div>
  </section>

  <section class="mempool-section" aria-label="Projected mempool blocks and confirmed blocks">
    <div class="mempool-section-bar">
      <div>
        <h4>Mempool Queue &amp; Recent Blocks</h4>
        <span class="muted small">Auto-advances live as blocks are mined &middot; Click any block to inspect</span>
      </div>
      <div class="mempool-block-legend" aria-label="Block fee color key">
        <span><i style="background:#16c784"></i>&lt;2</span>
        <span><i style="background:#93d900"></i>2&ndash;8</span>
        <span><i style="background:#f3d42f"></i>8&ndash;20</span>
        <span><i style="background:#ea8c00"></i>20&ndash;50</span>
        <span><i style="background:#ea3943"></i>50+ sat/vB</span>
      </div>
    </div>

    <div class="mempool-chain-layout">
      <div class="mempool-chain-group">
        <div class="mempool-chain-label mempool-chain-label-right">Upcoming Projected Blocks <span class="mempool-chain-arrow" aria-hidden="true"></span></div>
        <div class="mempool-blocks-strip is-projected-strip" data-mp-projected-blocks></div>
      </div>
      <div class="mempool-chain-divider" data-mp-tip-divider aria-hidden="true"></div>
      <div class="mempool-chain-group">
        <div class="mempool-chain-label">Recently Confirmed Blocks <span class="mempool-chain-hint">newest first</span></div>
        <div class="mempool-blocks-strip is-confirmed-strip" data-mp-confirmed-blocks></div>
      </div>
    </div>

    <div class="mempool-block-inspector" data-mp-block-inspector hidden></div>
  </section>

  <section class="mempool-section" aria-label="Multi-feed fee estimator comparison">
    <div class="mempool-section-bar">
      <h4>Multi-Feed Cross-Check</h4>
      <span class="muted small">Mempool.space projected mempool vs Blockstream Esplora (Bitcoin Core <code>estimatesmartfee</code>)</span>
    </div>
    <div class="mempool-compare-grid" data-mp-compare></div>
  </section>

  <footer class="mempool-footer muted small">
    <span>Live feeds: <a href="https://mempool.space/docs/api" target="_blank" rel="noopener noreferrer">Mempool.space API &amp; WebSocket</a> &middot; <a href="https://github.com/Blockstream/esplora/blob/master/API.md" target="_blank" rel="noopener noreferrer">Blockstream Esplora API</a></span>
    <span data-mp-feed-note>Click any fee tier card to copy rate</span>
  </footer>
</article>
<script defer src="<?= asset('assets/mempool.js') ?>"></script>
<?php
    return (string) ob_get_clean();
}

function render_bolt11_tool(): string
{
    return <<<'HTML'
<article class="tool-panel" data-bolt11-tool>
  <h3>BOLT11 Invoice Decoder</h3>
  <p class="muted">Paste a Lightning invoice to decode its contents. This tool runs entirely in your browser.</p>
  <textarea rows="3" placeholder="lnbc..." data-bolt11-input></textarea>
  <div class="button-row">
    <button type="button" class="button primary" data-bolt11-decode>Decode</button>
    <button type="button" class="button secondary" data-bolt11-clear>Clear</button>
  </div>
  <div class="notice error" data-bolt11-error hidden></div>
  <div class="result-panel" data-bolt11-result hidden></div>
</article>
HTML;
}

function render_converter_page(): string
{
    ob_start();
    ?>
<section class="container page-section">
  <nav class="breadcrumb" aria-label="Breadcrumb">
    <a href="/tools">Tools</a>
    <span>/</span>
    <span>Bitcoin Converter</span>
  </nav>
  <h1>Bitcoin Converter</h1>
  <p class="lede">
    Convert between sats, BTC and 150+ fiat currencies at the live price, travel back to any date
    since 2010 to see what an amount was worth then, and chart the BTC price over time.
  </p>
  <?= render_converter_tool() ?>
</section>
<?php
    return (string) ob_get_clean();
}

/** Starter widget for /tools: live conversion only, linking to the full /converter page. */
function render_converter_tools_card(): string
{
    return <<<'HTML'
<article class="tool-panel xconv xconv-compact" id="converter" data-xconv>
  <div class="xconv-head">
    <div>
      <h3>Bitcoin Converter</h3>
      <p class="muted small xconv-price" data-xconv-price>Loading live price&hellip;</p>
    </div>
    <a class="button primary inline mempool-btn-sm" href="/converter">Open full converter &#8599;</a>
  </div>
HTML
        . render_converter_fields()
        . <<<'HTML'
  <p class="muted small xconv-source">Time Travel to any date since 2010 and price charts are on the <a href="/converter">full converter</a>.</p>
</article>
HTML
        . '<script defer src="' . e(asset('assets/converter.js')) . '"></script>';
}

/** The linked fiat and bitcoin amount fields, shared by the full converter and the /tools widget. */
function render_converter_fields(): string
{
    return <<<'HTML'
  <div class="xconv-fields">
    <div class="xconv-field">
      <input type="text" inputmode="decimal" autocomplete="off" aria-label="Fiat amount" data-xconv-fiat>
      <span class="xconv-currency">
        <span class="xconv-currency-code" data-xconv-currency-code aria-hidden="true">USD</span>
        <select aria-label="Fiat currency" data-xconv-currency>
          <option value="USD">USD</option>
        </select>
      </span>
      <button type="button" class="xconv-copy" aria-label="Copy fiat amount" title="Copy" data-xconv-copy="fiat"><svg class="xconv-icon-copy" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><svg class="xconv-icon-done" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button>
    </div>
    <span class="xconv-swap" aria-hidden="true">&#8644;</span>
    <div class="xconv-field">
      <input type="text" inputmode="decimal" autocomplete="off" aria-label="Bitcoin amount" data-xconv-btc>
      <div class="xconv-units" role="radiogroup" aria-label="Bitcoin unit">
        <button type="button" role="radio" aria-checked="true" class="is-active" data-xconv-unit="SAT">SAT</button>
        <button type="button" role="radio" aria-checked="false" data-xconv-unit="BTC">BTC</button>
      </div>
      <button type="button" class="xconv-copy" aria-label="Copy bitcoin amount" title="Copy" data-xconv-copy="btc"><svg class="xconv-icon-copy" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><svg class="xconv-icon-done" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button>
    </div>
  </div>

HTML;
}

function render_converter_tool(): string
{
    return <<<'HTML'
<article class="tool-panel xconv" data-xconv>
  <div class="xconv-head">
    <div>
      <h3>Bitcoin Converter</h3>
      <p class="muted small xconv-price" data-xconv-price>Loading live price&hellip;</p>
    </div>
    <div class="mempool-mode-tabs" role="tablist" aria-label="Price mode">
      <button type="button" class="mempool-tab is-active" role="tab" aria-selected="true" data-xconv-mode="live">Live Price</button>
      <button type="button" class="mempool-tab" role="tab" aria-selected="false" data-xconv-mode="travel">Time Travel</button>
    </div>
  </div>

  <div class="xconv-travel" data-xconv-travel hidden>
    <label class="xconv-date">Price on
      <input type="date" min="2010-07-18" data-xconv-date>
    </label>
    <div class="xconv-chips" aria-label="Quick dates">
      <button type="button" class="xconv-chip" data-xconv-ago="1m">1 month ago</button>
      <button type="button" class="xconv-chip" data-xconv-ago="1y">1 year ago</button>
      <button type="button" class="xconv-chip" data-xconv-ago="4y">4 years ago</button>
      <button type="button" class="xconv-chip" data-xconv-ago="10y">10 years ago</button>
    </div>
  </div>

HTML
        . render_converter_fields()
        . <<<'HTML'
  <div class="xconv-compare" data-xconv-compare hidden></div>

  <div class="xconv-chart-card">
    <div class="xconv-chart-top">
      <p class="muted small" data-xconv-chart-label>BTC price</p>
      <div class="xconv-chart-controls">
      <div class="mempool-scale-toggle" role="group" aria-label="Y-axis scale">
        <button type="button" class="mempool-chip is-active" aria-pressed="true" data-xconv-scale="linear">Linear</button>
        <button type="button" class="mempool-chip" aria-pressed="false" data-xconv-scale="log">Log</button>
      </div>
      <div class="mempool-period-tabs" role="tablist" aria-label="Chart range">
        <button type="button" class="mempool-tab" role="tab" aria-selected="false" data-xconv-range="1d">1D</button>
        <button type="button" class="mempool-tab" role="tab" aria-selected="false" data-xconv-range="1w">1W</button>
        <button type="button" class="mempool-tab" role="tab" aria-selected="false" data-xconv-range="1m">1M</button>
        <button type="button" class="mempool-tab is-active" role="tab" aria-selected="true" data-xconv-range="1y">1Y</button>
        <button type="button" class="mempool-tab" role="tab" aria-selected="false" data-xconv-range="5y">5Y</button>
        <button type="button" class="mempool-tab" role="tab" aria-selected="false" data-xconv-range="all">All</button>
      </div>
      </div>
    </div>
    <div class="xconv-chart" data-xconv-chart>
      <svg viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="xconv-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ff4fd8" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#8b5cff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path class="xconv-area" data-xconv-area d=""/>
        <path class="xconv-line" data-xconv-line d=""/>
        <line class="xconv-marker" data-xconv-marker x1="0" x2="0" y1="0" y2="240" hidden/>
      </svg>
      <div class="xconv-axis-y" data-xconv-axis-y></div>
      <div class="xconv-hover" data-xconv-hover hidden><span class="xconv-dot"></span><div class="xconv-tip" data-xconv-tip></div></div>
      <div class="xconv-chart-empty muted small" data-xconv-chart-empty>Loading price history&hellip;</div>
    </div>
    <div class="xconv-axis-x muted small" data-xconv-axis-x></div>
    <p class="muted small xconv-hint" data-xconv-hint>Click the chart to travel to that date.</p>
  </div>

  <p class="muted small xconv-source">Live rates from Coinbase. Price history from mempool.space<span data-xconv-approx hidden>; for this currency it is estimated from the USD price at today&rsquo;s exchange rate</span>.</p>
</article>
HTML
        . '<script defer src="' . e(asset('assets/converter.js')) . '"></script>';
}

function render_channel_calculator_tool(): string
{
    return <<<'HTML'
<article class="tool-panel" data-channel-tool>
  <h3>Channel Size Calculator</h3>
  <p class="muted">Estimate optimal channel sizes based on your expected transaction volume.</p>
  <div class="form-grid">
    <label>Avg. Transaction Size (sats) <input type="text" inputmode="numeric" placeholder="50,000" data-avg-tx></label>
    <label>Monthly Transactions <input type="text" inputmode="numeric" placeholder="20" data-monthly-tx></label>
    <label>On-chain Fee Rate (sat/vB) <input type="text" inputmode="numeric" value="10" data-fee-rate></label>
    <label class="checkbox-label"><input type="checkbox" data-routing-node> I plan to route payments</label>
  </div>
  <div class="result-panel" data-channel-result hidden></div>
</article>
HTML;
}

function render_community_page(): string
{
    ob_start();
    ?>
<section class="container page-section">
  <h1>Community</h1>
  <p class="lede">Connect with Lightning Network node operators and share knowledge.</p>

  <section class="nostr-panel" data-nostr-latest>
    <div class="skeleton-line short"></div>
    <div class="skeleton-line"></div>
    <div class="skeleton-line medium"></div>
  </section>

  <div class="category-grid two-cols">
    <article class="panel">
      <h2>Become a Member</h2>
      <p class="muted">Membership takes two steps:</p>
      <ol class="join-steps compact">
        <li>
          <a class="join-step" href="https://amboss.space/community/6d41c0bd-6e39-40a2-a062-a809c2e8c2b5" target="_blank" rel="noopener noreferrer">
            <span class="step-num">1</span>
            <img src="<?= asset('icon_amboss.png') ?>" alt="" class="icon-uncropped">
            <span class="step-text"><strong>Sign up on Amboss</strong><small>Create an account and join the Nodestrich community.</small></span>
          </a>
        </li>
        <li>
          <a class="join-step" href="/signal" target="_blank" rel="noopener noreferrer">
            <span class="step-num">2</span>
            <img src="<?= asset('icon_Signal.png') ?>" alt="">
            <span class="step-text"><strong>Join the Signal group</strong><small>Request approval there to complete your membership.</small></span>
          </a>
        </li>
      </ol>
      <h3 class="panel-subhead">Stay updated</h3>
      <a class="updates-link" href="https://primal.net/p/npub1hxfkcs9gvtm49702rmwn2aeuvhkd2w6f0svm4sl84g8glhzx5u9srk5p6t" target="_blank" rel="noopener noreferrer">
        <img src="<?= asset('icon_nostr.png') ?>" alt="">
        <span><strong>Follow us on Nostr</strong> for general info and updates.</span>
      </a>
    </article>

    <article class="panel">
      <h2>Community Guidelines</h2>
      <ul class="plain-list">
        <li>Be respectful and helpful</li>
        <li>Help newcomers get started</li>
        <li>Share knowledge and experience</li>
        <li>Ask questions - all levels welcome!</li>
        <li>Contribute to documentation if you can</li>
        <li>No promotion of non-bitcoin projects</li>
      </ul>
    </article>
  </div>
</section>
<?php
    return (string) ob_get_clean();
}

function render_not_found_route(): array
{
    http_response_code(404);

    return [
        'Page Not Found',
        'The requested Nodestrich page could not be found.',
        '<section class="container page-section"><h1>Page Not Found</h1><p class="lede">The page you requested does not exist.</p><a class="button primary inline" href="/">Go to dashboard</a></section>',
    ];
}

<script lang="ts">
    export let show: boolean = false;
    export let title: string = ""
    export let closeable: boolean = true;
    export let updateCount: number = 0;

    function clickOutside(node) {
        const handleClick = (event) => {
            if (!node.contains(event.target)) {
                // The handler decides: a popup that is not closeable stays open.
                node.dispatchEvent(new CustomEvent("outclick"));
            }
        };

        document.addEventListener("click", handleClick, true);

        return {
            destroy() {
                document.removeEventListener("click", handleClick, true);
            }
        };
    }
</script>

<div 
    class="popup-background {show ? 'animate' : ''}" 
    style="pointer-events: {show ? 'auto' : 'none'}">
    {#if show}
        <div class="popup-body" 
            use:clickOutside on:outclick={() => (closeable && (show = false))}>
            {#if title !== ""}
                <div class="popup-header">
                    <span>{title}</span>
                </div>
            {/if}

            <div class="popup-content">
                <slot></slot>
            </div>
        </div>
    {/if}
</div>

<style lang="scss">
    .popup-background {
        position: fixed;
        top: 0;
        left: 0;
        z-index: 9999;
        width: 100vw;
        height: 100vh;
        background: rgba(0, 0, 0, 0);
        backdrop-filter: blur(0px);
        display: flex;
        justify-content: center;
        align-items: center;
        transition: background 0.25s, backdrop-filter 0.1s;
        pointer-events: none;

        &.animate {
            background: rgba(4, 4, 6, 0.6);
            backdrop-filter: blur(4px);
            pointer-events: auto;
        }
    }

    .popup-body {
        padding: 20px 22px;
        border-radius: var(--radius-lg);
        background-color: var(--panel);
        border: 1px solid var(--border-strong);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);

        max-width: 92vw;
        max-height: 90vh;
        overflow: auto;

        display: flex;
        flex-direction: column;
        gap: 4px;

        .popup-header {
            display: flex;
            align-items: center;

            span {
                font-size: 1rem;
                font-weight: 600;
                color: var(--text-strong);
                letter-spacing: 0.02em;
            }
        }

        .popup-content {
            display: flex;
            flex-direction: column;
            align-items: stretch;
        }
    }
</style>

<#import "template.ftl" as layout>
<#import "password-commons.ftl" as passwordCommons>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('password','password-confirm'); section>
    <#if section = "header">
        ${msg("updatePasswordTitle")}
    <#elseif section = "form">
        <form id="kc-passwd-update-form" action="${url.loginAction}" method="post" onsubmit="login.disabled = true; return true;">
            <label for="password-new">${msg("passwordNew")}</label>
            <div class="password">
                <input type="password" id="password-new" name="password-new" autofocus autocomplete="new-password"
                       aria-invalid="<#if messagesPerField.existsError('password','password-confirm')>true</#if>" />
                <button type="button" data-password-toggle aria-controls="password-new">${msg("showPassword")}</button>
            </div>
            <#if messagesPerField.existsError('password')>
                <p class="field-error" role="alert">${kcSanitize(messagesPerField.get('password'))?no_esc}</p>
            </#if>

            <label for="password-confirm">${msg("passwordConfirm")}</label>
            <div class="password">
                <input type="password" id="password-confirm" name="password-confirm" autocomplete="new-password"
                       aria-invalid="<#if messagesPerField.existsError('password-confirm')>true</#if>" />
                <button type="button" data-password-toggle aria-controls="password-confirm">${msg("showPassword")}</button>
            </div>
            <#if messagesPerField.existsError('password-confirm')>
                <p class="field-error" role="alert">${kcSanitize(messagesPerField.get('password-confirm'))?no_esc}</p>
            </#if>

            <@passwordCommons.logoutOtherSessions/>

            <#if isAppInitiatedAction??>
                <input name="login" type="submit" value="${msg("doSubmit")}" />
                <button class="cancel-button" type="submit" name="cancel-aia" value="true">${msg("doCancel")}</button>
            <#else>
                <input name="login" type="submit" value="${msg("doSubmit")}" />
            </#if>
        </form>
        <script>
            document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
                button.addEventListener("click", function (event) {
                    var input = document.getElementById(event.currentTarget.getAttribute("aria-controls"));
                    if (!input) {
                        return;
                    }
                    var showing = input.type === "text";
                    input.type = showing ? "password" : "text";
                    event.currentTarget.textContent = showing ? "${msg('showPassword')}" : "${msg('hidePassword')}";
                });
            });
        </script>
    </#if>
</@layout.registrationLayout>
